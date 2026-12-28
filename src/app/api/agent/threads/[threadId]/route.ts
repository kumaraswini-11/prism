import {
  deleteAiThread,
  getAiThreadMessages,
  updateAiThread,
} from "@/data/ai-thread";
import { getWorkspaceEntitlements } from "@/data/billing";
import { authorizeAgentRequest } from "@/features/agent/api-guard";
import { aiThreadPatchSchema } from "@/features/agent/schemas";

export async function GET(
  request: Request,
  context: { params: Promise<{ threadId: string }> },
) {
  const { threadId } = await context.params;
  const url = new URL(request.url);
  const workspaceSlug = url.searchParams.get("workspaceSlug")?.trim() ?? "";
  if (!workspaceSlug) {
    return Response.json(
      { error: "validation", message: "workspaceSlug is required." },
      { status: 400 },
    );
  }
  const authResult = await authorizeAgentRequest(workspaceSlug);
  if (!authResult.ok) {
    return authResult.response;
  }
  const { session, workspace } = authResult;
  const data = await getAiThreadMessages(
    workspace.id,
    session.user.id,
    threadId,
  );
  if (!data) {
    return Response.json(
      { error: "not_found", message: "Thread not found." },
      { status: 404 },
    );
  }
  return Response.json(data);
}

export async function PATCH(
  request: Request,
  context: { params: Promise<{ threadId: string }> },
) {
  const { threadId } = await context.params;
  const body = await request.json().catch(() => null);
  const parsed = aiThreadPatchSchema.safeParse(body);
  if (!parsed.success) {
    return Response.json(
      { error: "validation", message: "Invalid thread update." },
      { status: 400 },
    );
  }
  const authResult = await authorizeAgentRequest(parsed.data.workspaceSlug);
  if (!authResult.ok) {
    return authResult.response;
  }
  const { session, workspace } = authResult;
  const nextMode = parsed.data.mode;
  if (nextMode === "auto_safe") {
    const entitlements = await getWorkspaceEntitlements(workspace.id);
    if (!entitlements.limits.allowAutoSafeMode) {
      return Response.json(
        {
          error: "plan_required",
          message: "Auto (safe) mode requires the Pro plan.",
        },
        { status: 403 },
      );
    }
  }
  const updated = await updateAiThread({
    organizationId: workspace.id,
    userId: session.user.id,
    threadId,
    mode: nextMode,
    title: parsed.data.title,
  });
  if (!updated) {
    return Response.json(
      { error: "not_found", message: "Thread not found." },
      { status: 404 },
    );
  }
  return Response.json({ thread: updated });
}

export async function DELETE(
  request: Request,
  context: { params: Promise<{ threadId: string }> },
) {
  const { threadId } = await context.params;
  const url = new URL(request.url);
  const workspaceSlug = url.searchParams.get("workspaceSlug")?.trim() ?? "";
  if (!workspaceSlug) {
    return Response.json(
      { error: "validation", message: "workspaceSlug is required." },
      { status: 400 },
    );
  }
  const authResult = await authorizeAgentRequest(workspaceSlug);
  if (!authResult.ok) {
    return authResult.response;
  }
  const { session, workspace } = authResult;
  const deleted = await deleteAiThread({
    organizationId: workspace.id,
    userId: session.user.id,
    threadId,
  });
  if (!deleted) {
    return Response.json(
      { error: "not_found", message: "Thread not found." },
      { status: 404 },
    );
  }
  return Response.json({ ok: true });
}
