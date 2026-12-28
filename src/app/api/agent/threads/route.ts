import { createAiThread, listAiThreads } from "@/data/ai-thread";
import { getWorkspaceEntitlements } from "@/data/billing";
import { authorizeAgentRequest } from "@/features/agent/api-guard";
import { aiThreadCreateSchema } from "@/features/agent/schemas";

export async function GET(request: Request) {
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
  const entitlements = await getWorkspaceEntitlements(workspace.id);
  const limit = entitlements.limits.maxThreads ?? 30;
  const threads = await listAiThreads(workspace.id, session.user.id, limit);
  return Response.json({ threads });
}

export async function POST(request: Request) {
  const body = await request.json().catch(() => null);
  const parsed = aiThreadCreateSchema.safeParse(body);
  if (!parsed.success) {
    return Response.json(
      { error: "validation", message: "Invalid thread request." },
      { status: 400 },
    );
  }
  const authResult = await authorizeAgentRequest(parsed.data.workspaceSlug);
  if (!authResult.ok) {
    return authResult.response;
  }
  const { session, workspace } = authResult;
  const entitlements = await getWorkspaceEntitlements(workspace.id);
  const effectiveMode =
    parsed.data.mode === "auto_safe" && entitlements.limits.allowAutoSafeMode
      ? "auto_safe"
      : "ask";
  const thread = await createAiThread({
    organizationId: workspace.id,
    userId: session.user.id,
    title: parsed.data.title,
    mode: effectiveMode,
  });
  return Response.json({ thread }, { status: 201 });
}
