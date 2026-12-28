import {
  claimExecutedProposalForUndo,
  claimPendingProposal,
  finalizeProposalExecution,
  getAiProposalById,
} from "@/data/ai-proposal";
import { getWorkspaceEntitlements } from "@/data/billing";
import { authorizeAgentRequest } from "@/features/agent/api-guard";
import { aiProposalDecisionSchema } from "@/features/agent/schemas";
import { executeProposalTool, undoProposalTool } from "@/features/agent/tools";

export async function POST(
  request: Request,
  context: { params: Promise<{ proposalId: string }> },
) {
  const { proposalId } = await context.params;
  const body = await request.json().catch(() => null);
  const parsed = aiProposalDecisionSchema.safeParse(body);
  if (!parsed.success) {
    return Response.json(
      { error: "validation", message: "Invalid proposal decision." },
      { status: 400 },
    );
  }
  const authResult = await authorizeAgentRequest(parsed.data.workspaceSlug);
  if (!authResult.ok) {
    return authResult.response;
  }
  const { session, workspace } = authResult;
  const existing = await getAiProposalById(
    workspace.id,
    session.user.id,
    proposalId,
  );
  if (!existing) {
    return Response.json(
      { error: "not_found", message: "Proposal not found." },
      { status: 404 },
    );
  }

  const entitlements = await getWorkspaceEntitlements(workspace.id);
  const toolCtx = {
    organizationId: workspace.id,
    workspaceSlug: workspace.slug,
    userId: session.user.id,
    threadId: existing.threadId,
    mode: "ask" as const,
    planKey: entitlements.planKey,
    allowedToolTiers: entitlements.limits.allowedToolTiers,
  };

  if (parsed.data.decision === "reject") {
    const rejected = await claimPendingProposal(
      workspace.id,
      session.user.id,
      proposalId,
      "rejected",
    );
    if (!rejected) {
      return Response.json(
        { error: "conflict", message: "This proposal is no longer pending." },
        { status: 409 },
      );
    }
    return Response.json({
      ok: true,
      status: "rejected",
      message: "Proposal rejected.",
    });
  }

  if (parsed.data.decision === "undo") {
    const claimed = await claimExecutedProposalForUndo(
      workspace.id,
      session.user.id,
      proposalId,
    );
    if (!claimed) {
      return Response.json(
        { error: "conflict", message: "This action cannot be undone." },
        { status: 409 },
      );
    }
    const undone = await undoProposalTool(toolCtx, claimed);
    if (!undone.ok) {
      await finalizeProposalExecution(workspace.id, proposalId, {
        status: "executed",
      });
      return Response.json(
        { error: "failed", message: undone.summary },
        { status: 400 },
      );
    }
    return Response.json({
      ok: true,
      status: "undone",
      message: undone.summary,
      uiActions: undone.uiActions ?? [],
    });
  }

  // Approve decision — check expiration first, then claim atomically so
  // concurrent double-clicks cannot run the mutation twice.
  if (existing.status !== "pending") {
    return Response.json(
      { error: "conflict", message: "This proposal is no longer pending." },
      { status: 409 },
    );
  }
  if (existing.expiresAt.getTime() < Date.now()) {
    await finalizeProposalExecution(workspace.id, proposalId, {
      status: "expired",
    });
    return Response.json(
      { error: "expired", message: "This approval request expired." },
      { status: 410 },
    );
  }

  const claimed = await claimPendingProposal(
    workspace.id,
    session.user.id,
    proposalId,
    "approved",
  );
  if (!claimed) {
    return Response.json(
      { error: "conflict", message: "This proposal is already being handled." },
      { status: 409 },
    );
  }

  try {
    const outcome = await executeProposalTool(toolCtx, claimed);
    await finalizeProposalExecution(workspace.id, proposalId, {
      status: outcome.ok ? "executed" : "failed",
      previousState: outcome.previousState ?? null,
      result: outcome.data ?? { summary: outcome.summary },
    });
    if (!outcome.ok) {
      return Response.json(
        { error: "forbidden", message: outcome.summary },
        { status: 403 },
      );
    }
    return Response.json({
      ok: true,
      status: "approved",
      undoAvailable: Boolean(outcome.undoAvailable),
      message: outcome.summary,
      citations: outcome.citations ?? [],
      uiActions: outcome.uiActions ?? [],
    });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Failed to apply proposal.";
    await finalizeProposalExecution(workspace.id, proposalId, {
      status: "failed",
      result: { error: message },
    });
    return Response.json({ error: "failed", message }, { status: 500 });
  }
}
