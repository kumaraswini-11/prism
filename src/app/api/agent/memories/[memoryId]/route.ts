import { deleteAiMemory } from "@/data/ai-memory";
import { hasWorkspacePermission } from "@/data/workspace";
import { authorizeAgentRequest } from "@/features/agent/api-guard";

export async function DELETE(
  request: Request,
  context: { params: Promise<{ memoryId: string }> },
) {
  const { memoryId } = await context.params;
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
  const canManageWorkspace = await hasWorkspacePermission(
    workspace.id,
    "organization",
    "update",
  );
  const result = await deleteAiMemory({
    organizationId: workspace.id,
    userId: session.user.id,
    memoryId,
    canManageWorkspace,
  });
  if (!result.deleted) {
    return Response.json(
      {
        error: result.reason,
        message:
          result.reason === "forbidden"
            ? "You don't have permission to delete that memory."
            : "Memory not found.",
      },
      { status: result.reason === "forbidden" ? 403 : 404 },
    );
  }
  return Response.json({ ok: true });
}
