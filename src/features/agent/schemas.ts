import { z } from "zod";

import { AI_TOOL_TIER_VALUES } from "@/lib/billing/plans";

export const AI_EXECUTION_MODES = ["ask", "auto_safe"] as const;
export const aiExecutionModeSchema = z.enum(AI_EXECUTION_MODES);
export type AiExecutionMode = z.infer<typeof aiExecutionModeSchema>;

export const AI_TOOL_TIERS = AI_TOOL_TIER_VALUES;
export type AiToolTier = (typeof AI_TOOL_TIERS)[number];

export const AI_PROPOSAL_STATUSES = [
  "pending",
  "approved",
  "rejected",
  "executed",
  "failed",
  "expired",
  "undone",
] as const;
export type AiProposalStatus = (typeof AI_PROPOSAL_STATUSES)[number];

// Single source of truth for proposal tools that capture previousState and
// support one-click Undo across server dispatch and history reload.
export const UNDOABLE_AI_TOOLS = [
  "update_issue",
  "update_project",
  "archive_project",
  "unarchive_project",
  "update_team_key",
  "set_team_archived",
] as const;

export function isUndoableAiTool(toolName: string): boolean {
  return (UNDOABLE_AI_TOOLS as readonly string[]).includes(toolName);
}

export type AiStep = {
  id: string;
  label: string;
  status: "pending" | "running" | "done" | "waiting" | "error";
};

export type AiCitation = {
  id: string;
  label: string;
  href: string;
  kind: "issue" | "project" | "comment" | "update";
};

export type AiProposalChange = {
  field: string;
  from?: string;
  to: string;
};

export type AiProposal = {
  id: string;
  toolName: string;
  tier: AiToolTier;
  title: string;
  summary: string;
  changes: AiProposalChange[];
  status: "pending" | "approved" | "rejected" | "undone" | "failed" | "expired";
  undoAvailable?: boolean;
};

export type AiDisambiguationOption = {
  id: string;
  key: string;
  title: string;
  subtitle?: string;
};

export type AiDisambiguation = {
  prompt: string;
  options: AiDisambiguationOption[];
  selectedId?: string;
};

export type AiUiAction =
  | { type: "navigate_to"; href: string }
  | { type: "open_create_draft"; entity: "issue"; teamId?: string }
  | { type: "refresh" };

export type AiMessage = {
  id: string;
  role: "user" | "assistant";
  content: string;
  reasoning?: string;
  isReasoningStreaming?: boolean;
  viaVoice?: boolean;
  steps?: AiStep[];
  citations?: AiCitation[];
  proposal?: AiProposal;
  disambiguation?: AiDisambiguation;
  uiActions?: AiUiAction[];
  createdAt: string;
};

export type AiThreadSummary = {
  id: string;
  title: string;
  mode: AiExecutionMode;
  updatedAt: string;
};

// Runtime validation schemas for /api/agent/* boundaries.
export const aiContextSchema = z.object({
  workspaceSlug: z.string().min(1).max(120),
  pathname: z.string().min(1).max(500),
  teamKey: z.string().min(1).max(20).optional(),
  projectId: z.string().min(1).max(120).optional(),
  issueKey: z.string().min(1).max(40).optional(),
});
export type AiContextSnapshot = z.infer<typeof aiContextSchema>;

export const aiChatRequestSchema = z.object({
  threadId: z.string().min(1).max(120).optional(),
  mode: aiExecutionModeSchema.default("ask"),
  viaVoice: z.boolean().optional(),
  context: aiContextSchema,
  messages: z.array(z.unknown()).min(1).max(60),
});

export const aiThreadCreateSchema = z.object({
  workspaceSlug: z.string().min(1).max(120),
  title: z.string().trim().min(1).max(120).optional(),
  mode: aiExecutionModeSchema.default("ask"),
});

export const aiThreadPatchSchema = z.object({
  workspaceSlug: z.string().min(1).max(120),
  mode: aiExecutionModeSchema.optional(),
  title: z.string().trim().min(1).max(120).optional(),
});

export const aiProposalDecisionSchema = z.object({
  workspaceSlug: z.string().min(1).max(120),
  decision: z.enum(["approve", "reject", "undo"]),
});
