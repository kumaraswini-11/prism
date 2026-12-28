import "server-only";

import { type ToolSet, tool } from "ai";
import { z } from "zod";

import {
  createAiProposal,
  finalizeProposalExecution,
} from "@/data/ai-proposal";
import type {
  AiProposal,
  AiToolTier,
  AiUiAction,
} from "@/features/agent/schemas";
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
        row.toolName === "update_issue" &&
        Boolean(row.previousState)),
  };
}

// Handles HITL policy in ONE place:
// - `ask` mode pauses every write tool as a persisted pending ai_proposal.
// - `auto_safe` executes `write_safe` tools immediately (recording executed
//   ai_proposal + previousState for Undo) and still pauses confirm/destructive.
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

  if (!shouldAutoExecute) {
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
    return {
      status: "awaiting_approval",
      message: `Created approval request: ${preview.title}. Wait for the user to approve before assuming it happened.`,
      proposal: toUiProposal(proposal, false),
    };
  }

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

// Builds the route- & entitlement-scoped Vercel AI SDK v7 tool map.
// Every write executes strictly through src/data/* with injected org/user IDs.
export function buildAiSdkTools(
  ctx: AgentExecutionContext,
  onUiActions?: (actions: AiUiAction[]) => void,
): ToolSet {
  const canTier = (tier: AiToolTier) => ctx.allowedToolTiers.includes(tier);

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
  };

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
          execute: (normalized, proposalId) =>
            executeCreateIssue(ctx, normalized, proposalId),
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
          execute: (normalized, proposalId) =>
            executeUpdateIssue(ctx, normalized, proposalId),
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
          execute: (normalized, proposalId) =>
            executeAddComment(ctx, normalized, proposalId),
          onUiActions,
        }),
    });
  }

  if (canTier("write_destructive")) {
    tools.delete_issue = tool({
      description:
        "Permanently delete an issue. ALWAYS pauses for explicit human confirmation regardless of mode.",
      inputSchema: deleteIssueToolSchema,
      execute: async (args) =>
        runGovernedWrite({
          ctx,
          toolName: "delete_issue",
          tier: "write_destructive",
          preview: await previewDeleteIssue(ctx, args),
          execute: (normalized, proposalId) =>
            executeDeleteIssue(ctx, normalized, proposalId),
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
    default:
      return { ok: false, summary: `Unknown tool: ${proposal.toolName}` };
  }
}

export async function undoProposalTool(
  ctx: AgentExecutionContext,
  proposal: { id: string; toolName: string; previousState: unknown },
): Promise<ToolExecutionResult> {
  if (proposal.toolName === "update_issue" && proposal.previousState) {
    return undoUpdateIssue(
      ctx,
      proposal.previousState as Record<string, unknown>,
      proposal.id,
    );
  }
  return {
    ok: false,
    summary: "This action cannot be automatically undone.",
  };
}
