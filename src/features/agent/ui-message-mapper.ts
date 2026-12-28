import type { UIMessage } from "ai";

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

function humanizeToolName(rawName: string): string {
  const clean = rawName.startsWith("tool-") ? rawName.slice(5) : rawName;
  return clean.replace(/_/g, " ");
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

export function mapUiMessageToView(
  message: UIMessage,
  proposalOverrides: Record<
    string,
    { status: AiProposal["status"]; undoAvailable?: boolean }
  >,
): AiMessage {
  const textChunks: string[] = [];
  const steps: AiStep[] = [];
  const citationsById = new Map<string, AiCitation>();
  let proposal: AiProposal | undefined;

  const parts = message.parts as unknown[];
  for (let i = 0; i < parts.length; i += 1) {
    const raw = parts[i];
    if (!isRecord(raw) || typeof raw.type !== "string") continue;

    if (raw.type === "text" && typeof raw.text === "string") {
      textChunks.push(raw.text);
      continue;
    }

    if (raw.type.startsWith("tool-")) {
      const toolCallId =
        typeof raw.toolCallId === "string" ? raw.toolCallId : `tool-${i}`;
      const label = humanizeToolName(raw.type);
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

      steps.push({ id: toolCallId, label, status });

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
    steps: steps.length > 0 ? steps : undefined,
    citations: citationsById.size > 0 ? [...citationsById.values()] : undefined,
    proposal,
    createdAt: "",
  };
}
