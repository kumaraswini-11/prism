import { z } from "zod";

export const AI_EXECUTION_MODES = ["ask", "auto_safe"] as const;
export const aiExecutionModeSchema = z.enum(AI_EXECUTION_MODES);
export type AiExecutionMode = z.infer<typeof aiExecutionModeSchema>;

export const AI_TOOL_TIERS = [
  "read",
  "write_safe",
  "write_confirm",
  "write_destructive",
] as const;
export type AiToolTier = (typeof AI_TOOL_TIERS)[number];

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
  status: "pending" | "approved" | "rejected" | "undone";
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
  | { type: "open_create_draft"; entity: "issue" }
  | { type: "refresh" };

export type AiMessage = {
  id: string;
  role: "user" | "assistant";
  content: string;
  viaVoice?: boolean;
  steps?: AiStep[];
  citations?: AiCitation[];
  proposal?: AiProposal;
  disambiguation?: AiDisambiguation;
  uiActions?: AiUiAction[];
  createdAt: string;
};

export type AiThread = {
  id: string;
  title: string;
  mode: AiExecutionMode;
  updatedAt: string;
  messages: AiMessage[];
};
