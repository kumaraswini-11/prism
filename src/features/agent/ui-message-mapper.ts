import type { UIMessage } from "ai";
import { format, isToday, isYesterday } from "date-fns";

import type {
  AiCitation,
  AiContextSnapshot,
  AiMessage,
  AiProposal,
  AiStep,
  AiUiAction,
} from "@/features/agent/schemas";

export const QUICK_PROMPTS = [
  "List my open assigned issues",
  "Open Projects and summarize them",
  "Create a bug draft in the main team",
  "Show all teams and workflow states",
] as const;

export function extractAiContext(pathname: string): AiContextSnapshot {
  const segments = pathname.split("/").filter(Boolean);
  const workspaceSlug = segments[0] ?? "";
  let teamKey: string | undefined;
  let projectId: string | undefined;
  let issueKey: string | undefined;

  if (segments[1] === "teams" && segments[2]) {
    teamKey = segments[2].toUpperCase();
  } else if (segments[1] === "projects" && segments[2]) {
    projectId = segments[2];
  } else if (segments[1] === "issues" && segments[2]) {
    issueKey = segments[2].toUpperCase();
  }

  return {
    workspaceSlug,
    pathname,
    teamKey,
    projectId,
    issueKey,
  };
}

const TOOL_LABELS: Record<
  string,
  { running: string; done: string; waiting?: string }
> = {
  search_issues: { running: "Searching issues…", done: "Searched issues" },
  get_issue: {
    running: "Reading issue details…",
    done: "Loaded issue details",
  },
  list_team_issues: {
    running: "Fetching team issues…",
    done: "Loaded team issues",
  },
  list_my_assigned_issues: {
    running: "Checking your assigned work…",
    done: "Checked your assigned work",
  },
  list_teams: { running: "Reading teams…", done: "Loaded teams" },
  list_workflow_states: {
    running: "Checking workflow states…",
    done: "Checked workflow states",
  },
  list_projects: { running: "Reading projects…", done: "Loaded projects" },
  get_project: {
    running: "Reading project details…",
    done: "Loaded project details",
  },
  list_members: {
    running: "Reading workspace members…",
    done: "Loaded members",
  },
  list_cycles: { running: "Reading cycles…", done: "Loaded cycles" },
  get_cycle_progress: {
    running: "Checking cycle progress…",
    done: "Checked cycle progress",
  },
  get_activity_feed: {
    running: "Checking recent activity…",
    done: "Checked recent activity",
  },
  list_labels: { running: "Reading labels…", done: "Loaded labels" },
  list_saved_views: {
    running: "Reading saved views…",
    done: "Loaded saved views",
  },
  navigate_workspace: {
    running: "Opening page…",
    done: "Opened page in workspace",
  },
  open_create_issue_draft: {
    running: "Opening issue form…",
    done: "Opened New Issue dialog",
  },
  create_issue: {
    running: "Preparing issue…",
    done: "Created issue",
    waiting: "Proposed new issue",
  },
  update_issue: {
    running: "Preparing issue update…",
    done: "Updated issue",
    waiting: "Proposed issue update",
  },
  delete_issue: {
    running: "Checking issue deletion…",
    done: "Deleted issue",
    waiting: "Awaiting delete confirmation",
  },
  add_comment: {
    running: "Preparing comment…",
    done: "Added comment",
    waiting: "Proposed comment",
  },
  create_project: {
    running: "Preparing project…",
    done: "Created project",
    waiting: "Proposed new project",
  },
  update_project: {
    running: "Preparing project update…",
    done: "Updated project",
    waiting: "Proposed project update",
  },
  create_project_update: {
    running: "Preparing status update…",
    done: "Posted project update",
    waiting: "Proposed status update",
  },
  archive_project: {
    running: "Preparing archive…",
    done: "Archived project",
    waiting: "Proposed archiving project",
  },
  unarchive_project: {
    running: "Preparing restore…",
    done: "Restored project",
    waiting: "Proposed restoring project",
  },
  delete_project: {
    running: "Checking project deletion…",
    done: "Deleted project",
    waiting: "Awaiting delete confirmation",
  },
  create_cycle: {
    running: "Preparing cycle…",
    done: "Created cycle",
    waiting: "Proposed new cycle",
  },
  update_cycle: {
    running: "Preparing cycle update…",
    done: "Updated cycle",
    waiting: "Proposed cycle update",
  },
  activate_cycle: {
    running: "Preparing activation…",
    done: "Activated cycle",
    waiting: "Proposed activating cycle",
  },
  complete_cycle: {
    running: "Preparing rollover…",
    done: "Completed cycle",
    waiting: "Proposed completing cycle",
  },
  create_label: {
    running: "Preparing label…",
    done: "Created label",
    waiting: "Proposed new label",
  },
  update_label: {
    running: "Preparing label update…",
    done: "Updated label",
    waiting: "Proposed label update",
  },
  delete_label: {
    running: "Checking label deletion…",
    done: "Deleted label",
    waiting: "Awaiting delete confirmation",
  },
  save_view: {
    running: "Saving view…",
    done: "Saved view",
    waiting: "Proposed saved view",
  },
  delete_view: {
    running: "Checking view deletion…",
    done: "Deleted view",
    waiting: "Awaiting delete confirmation",
  },
  update_team_key: {
    running: "Preparing key change…",
    done: "Updated team key",
    waiting: "Proposed key change",
  },
  update_team_cycle_cadence: {
    running: "Preparing cadence update…",
    done: "Updated cycle cadence",
    waiting: "Proposed cadence update",
  },
  set_team_archived: {
    running: "Preparing team status change…",
    done: "Updated team status",
    waiting: "Proposed team status change",
  },
  semantic_search_issues: {
    running: "Searching by meaning…",
    done: "Searched workspace context",
  },
  find_similar_issues: {
    running: "Checking for duplicates…",
    done: "Checked similar issues",
  },
  decompose_spec_to_issues: {
    running: "Breaking down specification…",
    done: "Drafted issue breakdown",
  },
  list_memories: { running: "Checking saved memory…", done: "Checked memory" },
  save_memory: { running: "Saving preference…", done: "Saved memory" },
  delete_memory: { running: "Removing preference…", done: "Removed memory" },
};

function extractStepDetail(input: unknown): string | null {
  if (!isRecord(input)) return null;
  if (typeof input.teamKey === "string" && input.teamKey.trim()) {
    return input.teamKey.trim().toUpperCase();
  }
  if (typeof input.identifier === "string" && input.identifier.trim()) {
    return input.identifier.trim().toUpperCase();
  }
  if (
    typeof input.projectIdOrName === "string" &&
    input.projectIdOrName.trim()
  ) {
    return input.projectIdOrName.trim().slice(0, 28);
  }
  if (typeof input.query === "string" && input.query.trim()) {
    const q = input.query.trim();
    return q.length > 24 ? `"${q.slice(0, 24)}…"` : `"${q}"`;
  }
  return null;
}

function formatToolStepLabel(
  rawName: string,
  status: AiStep["status"],
  input?: unknown,
): string {
  const key = rawName.startsWith("tool-") ? rawName.slice(5) : rawName;
  const entry = TOOL_LABELS[key];
  const detail = extractStepDetail(input);
  let base: string;
  if (entry) {
    if (status === "running") {
      base = entry.running;
    } else if (status === "waiting") {
      base = entry.waiting ?? entry.running;
    } else if (status === "error") {
      base = `Could not complete: ${entry.done.toLowerCase()}`;
    } else {
      base = entry.done;
    }
  } else {
    const fallback = key.replace(/_/g, " ");
    base =
      status === "running"
        ? `Working (${fallback})…`
        : fallback.charAt(0).toUpperCase() + fallback.slice(1);
  }
  if (!detail) return base;
  return base.endsWith("…")
    ? `${base.slice(0, -1)} (${detail})…`
    : `${base} (${detail})`;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

export function extractToolUiActions(message: UIMessage): {
  toolCallId: string;
  actions: AiUiAction[];
}[] {
  const results: { toolCallId: string; actions: AiUiAction[] }[] = [];
  for (const raw of message.parts as unknown[]) {
    if (!isRecord(raw)) continue;
    if (
      typeof raw.type === "string" &&
      raw.type.startsWith("tool-") &&
      raw.state === "output-available" &&
      isRecord(raw.output) &&
      Array.isArray(raw.output.uiActions) &&
      typeof raw.toolCallId === "string"
    ) {
      results.push({
        toolCallId: raw.toolCallId,
        actions: raw.output.uiActions as AiUiAction[],
      });
    }
  }
  return results;
}

function formatMessageTime(iso?: string): string {
  if (!iso) return "";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  if (isToday(date)) return format(date, "pp");
  if (isYesterday(date)) return `Yesterday, ${format(date, "pp")}`;
  return format(date, "MMM d, pp");
}

export function mapUiMessageToView(
  message: UIMessage,
  proposalOverrides: Record<
    string,
    { status: AiProposal["status"]; undoAvailable?: boolean }
  >,
  timestampIso?: string,
): AiMessage {
  const textChunks: string[] = [];
  const reasoningChunks: string[] = [];
  let isReasoningStreaming = false;
  const steps: AiStep[] = [];
  const citationsById = new Map<string, AiCitation>();
  let proposal: AiProposal | undefined;

  const parts = message.parts as unknown[];
  for (let i = 0; i < parts.length; i += 1) {
    const raw = parts[i];
    if (!isRecord(raw) || typeof raw.type !== "string") continue;

    if (raw.type === "reasoning" && typeof raw.text === "string") {
      if (raw.text.trim()) {
        reasoningChunks.push(raw.text);
      }
      if (raw.state === "streaming") {
        isReasoningStreaming = true;
      }
      continue;
    }

    if (raw.type === "text" && typeof raw.text === "string") {
      textChunks.push(raw.text);
      continue;
    }

    if (raw.type.startsWith("tool-")) {
      const toolCallId =
        typeof raw.toolCallId === "string" ? raw.toolCallId : `tool-${i}`;
      const state = typeof raw.state === "string" ? raw.state : "";
      const output = isRecord(raw.output) ? raw.output : null;

      let status: AiStep["status"] = "running";
      if (state === "output-error") {
        status = "error";
      } else if (state === "output-available") {
        if (output?.status === "awaiting_approval") {
          status = "waiting";
        } else if (output?.status === "error") {
          status = "error";
        } else {
          status = "done";
        }
      }

      steps.push({
        id: toolCallId,
        label: formatToolStepLabel(raw.type, status, raw.input),
        status,
      });

      if (state === "output-available" && output) {
        if (Array.isArray(output.citations)) {
          for (const c of output.citations as AiCitation[]) {
            if (c?.id && c?.href) {
              citationsById.set(c.id, c);
            }
          }
        }
        if (
          isRecord(output.proposal) &&
          typeof output.proposal.id === "string"
        ) {
          const base = output.proposal as unknown as AiProposal;
          const override = proposalOverrides[base.id];
          proposal = override
            ? {
                ...base,
                status: override.status,
                undoAvailable: override.undoAvailable ?? base.undoAvailable,
              }
            : base;
        }
      }
    }
  }

  const effectiveRole: "user" | "assistant" =
    message.role === "user" ? "user" : "assistant";

  return {
    id: message.id,
    role: effectiveRole,
    content: textChunks.join("\n").trim(),
    reasoning:
      reasoningChunks.length > 0
        ? reasoningChunks.join("\n\n").trim()
        : undefined,
    isReasoningStreaming: isReasoningStreaming || undefined,
    steps: steps.length > 0 ? steps : undefined,
    citations: citationsById.size > 0 ? [...citationsById.values()] : undefined,
    proposal,
    createdAt: formatMessageTime(timestampIso),
  };
}
