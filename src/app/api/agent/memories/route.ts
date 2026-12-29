import { z } from "zod";

import { listAiMemories, upsertAiMemory } from "@/data/ai-memory";
import { getIndexedDocumentCount } from "@/data/ai-rag";
import { getWorkspaceEntitlements } from "@/data/billing";
import { hasWorkspacePermission } from "@/data/workspace";
import { authorizeAgentRequest } from "@/features/agent/api-guard";

const createMemoryRequestSchema = z.object({
  workspaceSlug: z.string().min(1).max(120),
  scope: z.enum(["user", "workspace"]).default("user"),
  key: z.string().trim().min(2).max(80),
  content: z.string().trim().min(2).max(600),
});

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
  const [memories, indexedCount, canManageWorkspace] = await Promise.all([
    listAiMemories({
      organizationId: workspace.id,
      userId: session.user.id,
      includeWorkspace: entitlements.limits.allowWorkspaceMemory,
    }),
    getIndexedDocumentCount(workspace.id),
    hasWorkspacePermission(workspace.id, "organization", "update"),
  ]);

  return Response.json({
    memories,
    indexedCount,
    allowRag: entitlements.limits.allowRag,
    allowWorkspaceMemory: entitlements.limits.allowWorkspaceMemory,
    canManageWorkspace,
  });
}

export async function POST(request: Request) {
  const body = await request.json().catch(() => null);
  const parsed = createMemoryRequestSchema.safeParse(body);
  if (!parsed.success) {
    return Response.json(
      { error: "validation", message: "Invalid memory entry." },
      { status: 400 },
    );
  }
  const authResult = await authorizeAgentRequest(parsed.data.workspaceSlug);
  if (!authResult.ok) {
    return authResult.response;
  }
  const { session, workspace } = authResult;

  if (parsed.data.scope === "workspace") {
    const [entitlements, allowed] = await Promise.all([
      getWorkspaceEntitlements(workspace.id),
      hasWorkspacePermission(workspace.id, "organization", "update"),
    ]);
    if (!entitlements.limits.allowWorkspaceMemory) {
      return Response.json(
        {
          error: "plan_required",
          message: "Workspace memory requires the Pro plan.",
        },
        { status: 403 },
      );
    }
    if (!allowed) {
      return Response.json(
        {
          error: "forbidden",
          message: "Only owners or admins can add workspace memory.",
        },
        { status: 403 },
      );
    }
  }

  const memory = await upsertAiMemory({
    organizationId: workspace.id,
    userId: session.user.id,
    scope: parsed.data.scope,
    key: parsed.data.key,
    content: parsed.data.content,
  });
  return Response.json({ memory }, { status: 201 });
}
