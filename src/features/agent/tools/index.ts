import "server-only";

import { type ToolSet, tool } from "ai";
import { z } from "zod";

import {
  createAiProposal,
  finalizeProposalExecution,
} from "@/data/ai-proposal";
import {
  type AiProposal,
  type AiToolTier,
  type AiUiAction,
  isUndoableAiTool,
} from "@/features/agent/schemas";
import {
  createCycleToolSchema,
  cycleActionToolSchema,
  executeActivateCycle,
  executeCompleteCycle,
  executeCreateCycle,
  executeUpdateCycle,
  getCycleProgressToolSchema,
  previewActivateCycle,
  previewCompleteCycle,
  previewCreateCycle,
  previewUpdateCycle,
  runGetCycleProgress,
  updateCycleToolSchema,
} from "@/features/agent/tools/cycles";
import {
  createIssueToolSchema,
  deleteIssueToolSchema,
  executeCreateIssue,
  executeDeleteIssue,
  executeUpdateIssue,
  getIssueSchema,
  listMyAssignedSchema,
  listTeamIssuesSchema,
  previewCreateIssue,
  previewDeleteIssue,
  previewUpdateIssue,
  runGetIssue,
  runListMyAssigned,
  runListTeamIssues,
  runSearchIssues,
  searchIssuesSchema,
  undoUpdateIssue,
  updateIssueToolSchema,
} from "@/features/agent/tools/issues";
import {
  createLabelToolSchema,
  deleteLabelToolSchema,
  deleteViewToolSchema,
  executeCreateLabel,
  executeDeleteLabel,
  executeDeleteView,
  executeSaveView,
  executeUpdateLabel,
  listSavedViewsToolSchema,
  previewCreateLabel,
  previewDeleteLabel,
  previewDeleteView,
  previewSaveView,
  previewUpdateLabel,
  runListLabels,
  runListSavedViews,
  saveViewToolSchema,
  updateLabelToolSchema,
} from "@/features/agent/tools/labels-views";
import {
  archiveProjectToolSchema,
  createProjectToolSchema,
  createProjectUpdateToolSchema,
  deleteProjectToolSchema,
  executeArchiveProject,
  executeCreateProject,
  executeCreateProjectUpdate,
  executeDeleteProject,
  executeUpdateProject,
  getProjectToolSchema,
  previewArchiveProject,
  previewCreateProject,
  previewCreateProjectUpdate,
  previewDeleteProject,
  previewUpdateProject,
  runGetProject,
  undoUpdateProject,
  updateProjectToolSchema,
} from "@/features/agent/tools/projects";
import {
  decomposeSpecSchema,
  deleteMemorySchema,
  findSimilarIssuesSchema,
  runDecomposeSpecToIssues,
  runDeleteMemory,
  runFindSimilarIssues,
  runListMemories,
  runSaveMemory,
  runSemanticSearch,
  saveMemorySchema,
  semanticSearchSchema,
} from "@/features/agent/tools/rag-memory";
import {
  executeSetTeamArchived,
  executeUpdateTeamCadence,
  executeUpdateTeamKey,
  previewSetTeamArchived,
  previewUpdateTeamCadence,
  previewUpdateTeamKey,
  setTeamArchivedToolSchema,
  updateTeamCadenceToolSchema,
  updateTeamKeyToolSchema,
} from "@/features/agent/tools/teams";
import type {
  AgentExecutionContext,
  ToolExecutionResult,
  ToolProposalPreview,
} from "@/features/agent/tools/types";
import {
  addCommentToolSchema,
  executeAddComment,
  listCyclesSchema,
  listWorkflowStatesSchema,
  navigateWorkspaceSchema,
  openCreateDraftSchema,
  previewAddComment,
  runGetActivityFeed,
  runListCycles,
  runListMembers,
  runListProjects,
  runListTeams,
  runListWorkflowStates,
  runNavigateWorkspace,
  runOpenCreateDraft,
} from "@/features/agent/tools/workspace";

const emptySchema = z.object({});

function toUiProposal(
  row: {
    id: string;
    toolName: string;
    tier: string;
    title: string;
    summary: string;
    changes: unknown;
    status: string;
    previousState: unknown;
  },
  undoAvailable = false,
): AiProposal {
  const mappedStatus =
    row.status === "executed"
      ? "approved"
      : (row.status as AiProposal["status"]);
  return {
    id: row.id,
    toolName: row.toolName,
    tier: row.tier as AiToolTier,
    title: row.title,
    summary: row.summary,
    changes: Array.isArray(row.changes)
      ? (row.changes as AiProposal["changes"])
      : [],
    status: mappedStatus,
    undoAvailable:
      undoAvailable ||
      (row.status === "executed" &&
        Boolean(row.previousState) &&
        isUndoableAiTool(row.toolName)),
  };
}

// Single HITL policy wrapper for every write tool across all domains.
async function runGovernedWrite({
  ctx,
  toolName,
  tier,
  preview,
  execute,
  onUiActions,
}: {
  ctx: AgentExecutionContext;
  toolName: string;
  tier: "write_safe" | "write_confirm" | "write_destructive";
  preview: ToolProposalPreview | { error: string };
  execute: (
    args: Record<string, unknown>,
    proposalId: string,
  ) => Promise<ToolExecutionResult>;
  onUiActions?: (actions: AiUiAction[]) => void;
}) {
  if ("error" in preview) {
    return { status: "error", message: preview.error };
  }

  const shouldAutoExecute = ctx.mode === "auto_safe" && tier === "write_safe";

  const proposal = await createAiProposal({
    threadId: ctx.threadId,
    organizationId: ctx.organizationId,
    requestedBy: ctx.userId,
    toolName,
    args: preview.normalizedArgs,
    title: preview.title,
    summary: preview.summary,
    changes: preview.changes,
    tier,
    status: "pending",
  });

  if (!shouldAutoExecute) {
    return {
      status: "awaiting_approval",
      message: `Created approval request: ${preview.title}. Wait for the user to approve before assuming it happened.`,
      proposal: toUiProposal(proposal, false),
    };
  }

  const outcome = await execute(preview.normalizedArgs, proposal.id);
  if (outcome.uiActions?.length) {
    onUiActions?.(outcome.uiActions);
  }
  const finalized = await finalizeProposalExecution(
    ctx.organizationId,
    proposal.id,
    {
      status: outcome.ok ? "executed" : "failed",
      previousState: outcome.previousState ?? null,
      result: outcome.data ?? { summary: outcome.summary },
    },
  );
  return {
    status: outcome.ok ? "executed" : "error",
    message: outcome.summary,
    proposal: finalized
      ? toUiProposal(finalized, Boolean(outcome.undoAvailable))
      : undefined,
    citations: outcome.citations ?? [],
  };
}

// Dynamic route- and intent-scoped domain selection (Spec 007 scaling rule):
// keeps Gemini's active tool count tight for accuracy, latency, and cost.
function selectActiveDomains(pathname = "", lastUserText = "") {
  const path = pathname.toLowerCase();
  const text = lastUserText.toLowerCase();
  return {
    projects:
      path.includes("/projects") ||
      /\b(project|projects|health|on.?track|at.?risk|off.?track|archive|milestone)\b/.test(
        text,
      ),
    cycles:
      path.includes("/cycles") ||
      /\b(cycle|cycles|sprint|rollover|activate|complete)\b/.test(text),
    labelsViews:
      path.includes("/labels") ||
      /\b(label|labels|tag|tags|view|views|bookmark|filter)\b/.test(text),
    teams:
      path.includes("/settings/teams") ||
      /\b(team|cadence|rename key|team key|archive team|restore team)\b/.test(
        text,
      ),
  };
}

// Domain ownership map used to filter an already-built ToolSet without
// constructing tools twice per request (validation uses full set; model gets
// core + route/intent-scoped domains).
const SCOPED_TOOL_DOMAINS: Record<
  "projects" | "cycles" | "labelsViews" | "teams",
  readonly string[]
> = {
  projects: [
    "get_project",
    "create_project",
    "update_project",
    "create_project_update",
    "archive_project",
    "unarchive_project",
    "delete_project",
  ],
  cycles: [
    "get_cycle_progress",
    "create_cycle",
    "update_cycle",
    "activate_cycle",
    "complete_cycle",
  ],
  labelsViews: [
    "list_labels",
    "list_saved_views",
    "create_label",
    "save_view",
    "update_label",
    "delete_label",
    "delete_view",
  ],
  teams: ["update_team_key", "update_team_cycle_cadence", "set_team_archived"],
};

export function filterToolSetByScope(
  allTools: ToolSet,
  pathname = "",
  lastUserText = "",
): ToolSet {
  const active = selectActiveDomains(pathname, lastUserText);
  const excluded = new Set<string>();
  for (const [domain, names] of Object.entries(SCOPED_TOOL_DOMAINS) as [
    keyof typeof SCOPED_TOOL_DOMAINS,
    readonly string[],
  ][]) {
    if (!active[domain]) {
      for (const name of names) {
        excluded.add(name);
      }
    }
  }
  const filtered: ToolSet = {};
  for (const [name, definition] of Object.entries(allTools)) {
    if (!excluded.has(name)) {
      filtered[name] = definition;
    }
  }
  return filtered;
}

export type ToolScopeOptions = {
  pathname?: string;
  lastUserText?: string;
  includeAll?: boolean;
};

// Builds the route- & entitlement-scoped Vercel AI SDK v7 tool map.
// Every write executes strictly through src/data/* with injected org/user IDs.
export function buildAiSdkTools(
  ctx: AgentExecutionContext,
  scope: ToolScopeOptions = {},
  onUiActions?: (actions: AiUiAction[]) => void,
): ToolSet {
  const canTier = (tier: AiToolTier) => ctx.allowedToolTiers.includes(tier);
  const domains = scope.includeAll
    ? { projects: true, cycles: true, labelsViews: true, teams: true }
    : selectActiveDomains(scope.pathname, scope.lastUserText);

  const tools: ToolSet = {
    search_issues: tool({
      description:
        "Search issues in the workspace by title or exact human identifier (e.g. ENG-18).",
      inputSchema: searchIssuesSchema,
      execute: (args) => runSearchIssues(ctx, args),
    }),
    get_issue: tool({
      description:
        "Get full details of one issue by human identifier (e.g. ENG-18).",
      inputSchema: getIssueSchema,
      execute: (args) => runGetIssue(ctx, args),
    }),
    list_team_issues: tool({
      description: "List recent issues for a team by its key (e.g. ENG).",
      inputSchema: listTeamIssuesSchema,
      execute: (args) => runListTeamIssues(ctx, args),
    }),
    list_my_assigned_issues: tool({
      description: "List open issues assigned to the current signed-in user.",
      inputSchema: listMyAssignedSchema,
      execute: (args) => runListMyAssigned(ctx, args),
    }),
    list_teams: tool({
      description: "List all active teams and their keys in the workspace.",
      inputSchema: emptySchema,
      execute: () => runListTeams(ctx),
    }),
    list_workflow_states: tool({
      description:
        "List valid workflow state names for a team before creating or moving an issue.",
      inputSchema: listWorkflowStatesSchema,
      execute: (args) => runListWorkflowStates(ctx, args),
    }),
    list_projects: tool({
      description: "List active projects in the workspace.",
      inputSchema: emptySchema,
      execute: () => runListProjects(ctx),
    }),
    list_members: tool({
      description: "List workspace members and their roles.",
      inputSchema: emptySchema,
      execute: () => runListMembers(ctx),
    }),
    list_cycles: tool({
      description: "List recent and active cycles for a team.",
      inputSchema: listCyclesSchema,
      execute: (args) => runListCycles(ctx, args),
    }),
    get_activity_feed: tool({
      description: "Read recent workspace activity events.",
      inputSchema: emptySchema,
      execute: () => runGetActivityFeed(ctx),
    }),
    navigate_workspace: tool({
      description:
        "Navigate the user's main workspace pane live to home, my-work, projects, team-issues, or an issue.",
      inputSchema: navigateWorkspaceSchema,
      execute: async (args) => {
        const res = await runNavigateWorkspace(ctx, args);
        if (res.uiActions?.length) {
          onUiActions?.(res.uiActions);
        }
        return res;
      },
    }),
    open_create_issue_draft: tool({
      description:
        "Open the New Issue dialog on the user's screen so they can fill or confirm fields live.",
      inputSchema: openCreateDraftSchema,
      execute: async (args) => {
        const res = await runOpenCreateDraft(ctx, args);
        if (res.uiActions?.length) {
          onUiActions?.(res.uiActions);
        }
        return res;
      },
    }),
    list_memories: tool({
      description: "List saved user and workspace AI memory entries.",
      inputSchema: emptySchema,
      execute: () => runListMemories(ctx),
    }),
    save_memory: tool({
      description:
        "Save a concise durable preference or convention so future conversations remember it.",
      inputSchema: saveMemorySchema,
      execute: (args) => runSaveMemory(ctx, args),
    }),
    delete_memory: tool({
      description: "Delete a saved memory entry by its ID.",
      inputSchema: deleteMemorySchema,
      execute: (args) => runDeleteMemory(ctx, args),
    }),
  };

  if (ctx.planKey === "pro") {
    tools.semantic_search_issues = tool({
      description:
        "Hybrid semantic + keyword search (pgvector + FTS + RRF) over issues, comments, projects, and updates.",
      inputSchema: semanticSearchSchema,
      execute: (args) => runSemanticSearch(ctx, args),
    });
    tools.find_similar_issues = tool({
      description:
        "Find likely duplicate or semantically related issues for an issue key (ENG-18) or draft description.",
      inputSchema: findSimilarIssuesSchema,
      execute: (args) => runFindSimilarIssues(ctx, args),
    });
    tools.decompose_spec_to_issues = tool({
      description:
        "Break a PRD or meeting note into a structured parent issue plus sub-issues with acceptance criteria (review before creating).",
      inputSchema: decomposeSpecSchema,
      execute: (args) => runDecomposeSpecToIssues(ctx, args),
    });
  }

  if (canTier("write_safe")) {
    tools.create_issue = tool({
      description:
        "Create a new issue in a team. Respects Ask for review vs Auto (safe) mode.",
      inputSchema: createIssueToolSchema,
      execute: async (args) =>
        runGovernedWrite({
          ctx,
          toolName: "create_issue",
          tier: "write_safe",
          preview: await previewCreateIssue(ctx, args),
          execute: (n, id) => executeCreateIssue(ctx, n, id),
          onUiActions,
        }),
    });
    tools.update_issue = tool({
      description:
        "Update an issue's title, description, workflow state, or priority. Reversible with Undo.",
      inputSchema: updateIssueToolSchema,
      execute: async (args) =>
        runGovernedWrite({
          ctx,
          toolName: "update_issue",
          tier: "write_safe",
          preview: await previewUpdateIssue(ctx, args),
          execute: (n, id) => executeUpdateIssue(ctx, n, id),
          onUiActions,
        }),
    });
    tools.add_comment = tool({
      description: "Add a comment to an issue identified by KEY-NUM.",
      inputSchema: addCommentToolSchema,
      execute: async (args) =>
        runGovernedWrite({
          ctx,
          toolName: "add_comment",
          tier: "write_safe",
          preview: await previewAddComment(ctx, args),
          execute: (n, id) => executeAddComment(ctx, n, id),
          onUiActions,
        }),
    });
  }

  if (canTier("write_destructive")) {
    tools.delete_issue = tool({
      description:
        "Permanently delete an issue. ALWAYS pauses for explicit human confirmation.",
      inputSchema: deleteIssueToolSchema,
      execute: async (args) =>
        runGovernedWrite({
          ctx,
          toolName: "delete_issue",
          tier: "write_destructive",
          preview: await previewDeleteIssue(ctx, args),
          execute: (n, id) => executeDeleteIssue(ctx, n, id),
          onUiActions,
        }),
    });
  }

  if (domains.projects) {
    tools.get_project = tool({
      description:
        "Get a project's details, progress metrics, and recent status updates by name or ID.",
      inputSchema: getProjectToolSchema,
      execute: (args) => runGetProject(ctx, args),
    });
    if (canTier("write_safe")) {
      tools.create_project = tool({
        description: "Create a new workspace project.",
        inputSchema: createProjectToolSchema,
        execute: async (args) =>
          runGovernedWrite({
            ctx,
            toolName: "create_project",
            tier: "write_safe",
            preview: await previewCreateProject(ctx, args),
            execute: (n, id) => executeCreateProject(ctx, n, id),
            onUiActions,
          }),
      });
      tools.update_project = tool({
        description:
          "Update a project's name, status, description, or target date.",
        inputSchema: updateProjectToolSchema,
        execute: async (args) =>
          runGovernedWrite({
            ctx,
            toolName: "update_project",
            tier: "write_safe",
            preview: await previewUpdateProject(ctx, args),
            execute: (n, id) => executeUpdateProject(ctx, n, id),
            onUiActions,
          }),
      });
      tools.create_project_update = tool({
        description: "Post a health status update on a project.",
        inputSchema: createProjectUpdateToolSchema,
        execute: async (args) =>
          runGovernedWrite({
            ctx,
            toolName: "create_project_update",
            tier: "write_safe",
            preview: await previewCreateProjectUpdate(ctx, args),
            execute: (n, id) => executeCreateProjectUpdate(ctx, n, id),
            onUiActions,
          }),
      });
    }
    if (canTier("write_confirm")) {
      tools.archive_project = tool({
        description: "Archive a project (hides it from active navigation).",
        inputSchema: archiveProjectToolSchema,
        execute: async (args) =>
          runGovernedWrite({
            ctx,
            toolName: "archive_project",
            tier: "write_confirm",
            preview: await previewArchiveProject(ctx, args, true),
            execute: (n, id) => executeArchiveProject(ctx, n, id),
            onUiActions,
          }),
      });
      tools.unarchive_project = tool({
        description: "Restore an archived project back to active navigation.",
        inputSchema: archiveProjectToolSchema,
        execute: async (args) =>
          runGovernedWrite({
            ctx,
            toolName: "unarchive_project",
            tier: "write_confirm",
            preview: await previewArchiveProject(ctx, args, false),
            execute: (n, id) => executeArchiveProject(ctx, n, id),
            onUiActions,
          }),
      });
    }
    if (canTier("write_destructive")) {
      tools.delete_project = tool({
        description:
          "Permanently delete a project (detaches issues, deletes updates). Always requires confirmation.",
        inputSchema: deleteProjectToolSchema,
        execute: async (args) =>
          runGovernedWrite({
            ctx,
            toolName: "delete_project",
            tier: "write_destructive",
            preview: await previewDeleteProject(ctx, args),
            execute: (n, id) => executeDeleteProject(ctx, n, id),
            onUiActions,
          }),
      });
    }
  }

  if (domains.cycles) {
    tools.get_cycle_progress = tool({
      description: "Get progress metrics (done/total) for a team's cycles.",
      inputSchema: getCycleProgressToolSchema,
      execute: (args) => runGetCycleProgress(ctx, args),
    });
    if (canTier("write_safe")) {
      tools.create_cycle = tool({
        description: "Create a new upcoming cycle for a team.",
        inputSchema: createCycleToolSchema,
        execute: async (args) =>
          runGovernedWrite({
            ctx,
            toolName: "create_cycle",
            tier: "write_safe",
            preview: await previewCreateCycle(ctx, args),
            execute: (n, id) => executeCreateCycle(ctx, n, id),
            onUiActions,
          }),
      });
      tools.update_cycle = tool({
        description: "Update an upcoming cycle's name or dates.",
        inputSchema: updateCycleToolSchema,
        execute: async (args) =>
          runGovernedWrite({
            ctx,
            toolName: "update_cycle",
            tier: "write_safe",
            preview: await previewUpdateCycle(ctx, args),
            execute: (n, id) => executeUpdateCycle(ctx, n, id),
            onUiActions,
          }),
      });
    }
    if (canTier("write_confirm")) {
      tools.activate_cycle = tool({
        description: "Activate an upcoming cycle as the team's active sprint.",
        inputSchema: cycleActionToolSchema,
        execute: async (args) =>
          runGovernedWrite({
            ctx,
            toolName: "activate_cycle",
            tier: "write_confirm",
            preview: await previewActivateCycle(ctx, args),
            execute: (n, id) => executeActivateCycle(ctx, n, id),
            onUiActions,
          }),
      });
      tools.complete_cycle = tool({
        description:
          "Complete the active cycle and roll all unfinished issues into the next cycle.",
        inputSchema: cycleActionToolSchema,
        execute: async (args) =>
          runGovernedWrite({
            ctx,
            toolName: "complete_cycle",
            tier: "write_confirm",
            preview: await previewCompleteCycle(ctx, args),
            execute: (n, id) => executeCompleteCycle(ctx, n, id),
            onUiActions,
          }),
      });
    }
  }

  if (domains.labelsViews) {
    tools.list_labels = tool({
      description: "List workspace and team labels.",
      inputSchema: emptySchema,
      execute: () => runListLabels(ctx),
    });
    tools.list_saved_views = tool({
      description: "List saved filter views for a team.",
      inputSchema: listSavedViewsToolSchema,
      execute: (args) => runListSavedViews(ctx, args),
    });
    if (canTier("write_safe")) {
      tools.create_label = tool({
        description: "Create a workspace or team label.",
        inputSchema: createLabelToolSchema,
        execute: async (args) =>
          runGovernedWrite({
            ctx,
            toolName: "create_label",
            tier: "write_safe",
            preview: await previewCreateLabel(ctx, args),
            execute: (n, id) => executeCreateLabel(ctx, n, id),
            onUiActions,
          }),
      });
      tools.save_view = tool({
        description: "Save a named filter view bookmark for a team.",
        inputSchema: saveViewToolSchema,
        execute: async (args) =>
          runGovernedWrite({
            ctx,
            toolName: "save_view",
            tier: "write_safe",
            preview: await previewSaveView(ctx, args),
            execute: (n, id) => executeSaveView(ctx, n, id),
            onUiActions,
          }),
      });
    }
    if (canTier("write_confirm")) {
      tools.update_label = tool({
        description: "Update a label's name and color.",
        inputSchema: updateLabelToolSchema,
        execute: async (args) =>
          runGovernedWrite({
            ctx,
            toolName: "update_label",
            tier: "write_confirm",
            preview: await previewUpdateLabel(ctx, args),
            execute: (n, id) => executeUpdateLabel(ctx, n, id),
            onUiActions,
          }),
      });
    }
    if (canTier("write_destructive")) {
      tools.delete_label = tool({
        description: "Permanently delete a label from the workspace.",
        inputSchema: deleteLabelToolSchema,
        execute: async (args) =>
          runGovernedWrite({
            ctx,
            toolName: "delete_label",
            tier: "write_destructive",
            preview: await previewDeleteLabel(ctx, args),
            execute: (n, id) => executeDeleteLabel(ctx, n, id),
            onUiActions,
          }),
      });
      tools.delete_view = tool({
        description: "Permanently delete a saved view.",
        inputSchema: deleteViewToolSchema,
        execute: async (args) =>
          runGovernedWrite({
            ctx,
            toolName: "delete_view",
            tier: "write_destructive",
            preview: await previewDeleteView(ctx, args),
            execute: (n, id) => executeDeleteView(ctx, n, id),
            onUiActions,
          }),
      });
    }
  }

  if (domains.teams && canTier("write_confirm")) {
    tools.update_team_key = tool({
      description: "Rename a team's short key prefix (e.g. ENG -> CORE).",
      inputSchema: updateTeamKeyToolSchema,
      execute: async (args) =>
        runGovernedWrite({
          ctx,
          toolName: "update_team_key",
          tier: "write_confirm",
          preview: await previewUpdateTeamKey(ctx, args),
          execute: (n, id) => executeUpdateTeamKey(ctx, n, id),
          onUiActions,
        }),
    });
    tools.update_team_cycle_cadence = tool({
      description: "Update a team's default cycle cadence (1–4 weeks or null).",
      inputSchema: updateTeamCadenceToolSchema,
      execute: async (args) =>
        runGovernedWrite({
          ctx,
          toolName: "update_team_cycle_cadence",
          tier: "write_confirm",
          preview: await previewUpdateTeamCadence(ctx, args),
          execute: (n, id) => executeUpdateTeamCadence(ctx, n, id),
          onUiActions,
        }),
    });
    tools.set_team_archived = tool({
      description: "Archive or restore a team.",
      inputSchema: setTeamArchivedToolSchema,
      execute: async (args) =>
        runGovernedWrite({
          ctx,
          toolName: "set_team_archived",
          tier: "write_confirm",
          preview: await previewSetTeamArchived(ctx, args),
          execute: (n, id) => executeSetTeamArchived(ctx, n, id),
          onUiActions,
        }),
    });
  }

  return tools;
}

export async function executeProposalTool(
  ctx: AgentExecutionContext,
  proposal: { id: string; toolName: string; args: unknown },
): Promise<ToolExecutionResult> {
  const args = (proposal.args ?? {}) as Record<string, unknown>;
  switch (proposal.toolName) {
    case "create_issue":
      return executeCreateIssue(ctx, args, proposal.id);
    case "update_issue":
      return executeUpdateIssue(ctx, args, proposal.id);
    case "add_comment":
      return executeAddComment(ctx, args, proposal.id);
    case "delete_issue":
      return executeDeleteIssue(ctx, args, proposal.id);
    case "create_project":
      return executeCreateProject(ctx, args, proposal.id);
    case "update_project":
      return executeUpdateProject(ctx, args, proposal.id);
    case "create_project_update":
      return executeCreateProjectUpdate(ctx, args, proposal.id);
    case "archive_project":
    case "unarchive_project":
      return executeArchiveProject(ctx, args, proposal.id);
    case "delete_project":
      return executeDeleteProject(ctx, args, proposal.id);
    case "create_cycle":
      return executeCreateCycle(ctx, args, proposal.id);
    case "update_cycle":
      return executeUpdateCycle(ctx, args, proposal.id);
    case "activate_cycle":
      return executeActivateCycle(ctx, args, proposal.id);
    case "complete_cycle":
      return executeCompleteCycle(ctx, args, proposal.id);
    case "create_label":
      return executeCreateLabel(ctx, args, proposal.id);
    case "update_label":
      return executeUpdateLabel(ctx, args, proposal.id);
    case "delete_label":
      return executeDeleteLabel(ctx, args, proposal.id);
    case "save_view":
      return executeSaveView(ctx, args, proposal.id);
    case "delete_view":
      return executeDeleteView(ctx, args, proposal.id);
    case "update_team_key":
      return executeUpdateTeamKey(ctx, args, proposal.id);
    case "update_team_cycle_cadence":
      return executeUpdateTeamCadence(ctx, args, proposal.id);
    case "set_team_archived":
      return executeSetTeamArchived(ctx, args, proposal.id);
    default:
      return { ok: false, summary: `Unknown tool: ${proposal.toolName}` };
  }
}

export async function undoProposalTool(
  ctx: AgentExecutionContext,
  proposal: { id: string; toolName: string; previousState: unknown },
): Promise<ToolExecutionResult> {
  if (!proposal.previousState) {
    return {
      ok: false,
      summary: "This action cannot be automatically undone.",
    };
  }
  const prev = proposal.previousState as Record<string, unknown>;
  switch (proposal.toolName) {
    case "update_issue":
      return undoUpdateIssue(ctx, prev, proposal.id);
    case "update_project":
      return undoUpdateProject(ctx, prev, proposal.id);
    case "archive_project":
    case "unarchive_project":
      return executeArchiveProject(ctx, prev, proposal.id, { isUndo: true });
    case "update_team_key":
      return executeUpdateTeamKey(ctx, prev, proposal.id, { isUndo: true });
    case "set_team_archived":
      return executeSetTeamArchived(ctx, prev, proposal.id, { isUndo: true });
    default:
      return {
        ok: false,
        summary: "This action cannot be automatically undone.",
      };
  }
}
