import type {
  AiCitation,
  AiExecutionMode,
  AiProposal,
  AiToolTier,
  AiUiAction,
} from "@/features/agent/schemas";
import type { PlanKey } from "@/lib/billing/plans";

export type AgentExecutionContext = {
  organizationId: string;
  workspaceSlug: string;
  userId: string;
  threadId: string;
  mode: AiExecutionMode;
  planKey: PlanKey;
  allowedToolTiers: readonly AiToolTier[];
};

export type AgentToolSideEffects = {
  citations: AiCitation[];
  uiActions: AiUiAction[];
  proposals: AiProposal[];
};

export type ToolProposalPreview = {
  title: string;
  summary: string;
  changes: { field: string; from?: string; to: string }[];
  normalizedArgs: Record<string, unknown>;
};

export type ToolExecutionResult = {
  ok: boolean;
  summary: string;
  data?: Record<string, unknown>;
  previousState?: Record<string, unknown> | null;
  citations?: AiCitation[];
  uiActions?: AiUiAction[];
  undoAvailable?: boolean;
};
