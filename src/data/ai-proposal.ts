import "server-only";

import { and, eq } from "drizzle-orm";

import { db } from "@/db";
import { aiProposal } from "@/db/schema";

const PROPOSAL_TTL_MS = 24 * 60 * 60 * 1000;

export type CreateAiProposalInput = {
  threadId: string;
  organizationId: string;
  requestedBy: string;
  toolName: string;
  args: Record<string, unknown>;
  title: string;
  summary: string;
  changes: { field: string; from?: string; to: string }[];
  tier: "write_safe" | "write_confirm" | "write_destructive";
  status?: "pending" | "executed";
  previousState?: Record<string, unknown> | null;
  result?: Record<string, unknown> | null;
};

export async function createAiProposal(input: CreateAiProposalInput) {
  const id = crypto.randomUUID();
  const now = new Date();
  const status = input.status ?? "pending";
  const [created] = await db
    .insert(aiProposal)
    .values({
      id,
      threadId: input.threadId,
      organizationId: input.organizationId,
      requestedBy: input.requestedBy,
      toolName: input.toolName,
      args: input.args,
      title: input.title,
      summary: input.summary,
      changes: input.changes,
      tier: input.tier,
      status,
      previousState: input.previousState ?? null,
      result: input.result ?? null,
      expiresAt: new Date(now.getTime() + PROPOSAL_TTL_MS),
      resolvedAt: status === "executed" ? now : null,
    })
    .returning();
  if (!created) {
    throw new Error("Failed to create AI proposal.");
  }
  return created;
}

export async function getAiProposalById(
  organizationId: string,
  userId: string,
  proposalId: string,
) {
  const rows = await db
    .select()
    .from(aiProposal)
    .where(
      and(
        eq(aiProposal.id, proposalId),
        eq(aiProposal.organizationId, organizationId),
        eq(aiProposal.requestedBy, userId),
      ),
    )
    .limit(1);
  return rows[0] ?? null;
}

// Atomic state-transition guards prevent double-clicking Approve or Undo from
// executing the same mutation twice (idempotency at the DB boundary).
export async function claimPendingProposal(
  organizationId: string,
  userId: string,
  proposalId: string,
  nextStatus: "approved" | "rejected",
) {
  const rows = await db
    .update(aiProposal)
    .set({
      status: nextStatus,
      resolvedAt: new Date(),
    })
    .where(
      and(
        eq(aiProposal.id, proposalId),
        eq(aiProposal.organizationId, organizationId),
        eq(aiProposal.requestedBy, userId),
        eq(aiProposal.status, "pending"),
      ),
    )
    .returning();
  return rows[0] ?? null;
}

export async function finalizeProposalExecution(
  organizationId: string,
  proposalId: string,
  patch: {
    status: "executed" | "failed" | "expired" | "undone";
    previousState?: Record<string, unknown> | null;
    result?: Record<string, unknown> | null;
  },
) {
  const [updated] = await db
    .update(aiProposal)
    .set({
      status: patch.status,
      ...(patch.previousState !== undefined
        ? { previousState: patch.previousState }
        : {}),
      ...(patch.result !== undefined ? { result: patch.result } : {}),
      resolvedAt: new Date(),
    })
    .where(
      and(
        eq(aiProposal.id, proposalId),
        eq(aiProposal.organizationId, organizationId),
      ),
    )
    .returning();
  return updated ?? null;
}

export async function claimExecutedProposalForUndo(
  organizationId: string,
  userId: string,
  proposalId: string,
) {
  const rows = await db
    .update(aiProposal)
    .set({
      status: "undone",
      resolvedAt: new Date(),
    })
    .where(
      and(
        eq(aiProposal.id, proposalId),
        eq(aiProposal.organizationId, organizationId),
        eq(aiProposal.requestedBy, userId),
        eq(aiProposal.status, "executed"),
      ),
    )
    .returning();
  return rows[0] ?? null;
}
