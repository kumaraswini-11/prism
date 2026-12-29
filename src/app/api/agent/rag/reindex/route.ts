import { z } from "zod";

import { getWorkspaceEntitlements } from "@/data/billing";
import { hasWorkspacePermission } from "@/data/workspace";
import { authorizeAgentRequest } from "@/features/agent/api-guard";
import { isAiConfigured } from "@/features/agent/provider";
import { syncWorkspaceEmbeddings } from "@/features/agent/rag-service";

const reindexSchema = z.object({
  workspaceSlug: z.string().min(1).max(120),
});

export async function POST(request: Request) {
  if (!isAiConfigured()) {
    return Response.json(
      {
        error: "not_configured",
        message:
          "GOOGLE_GENERATIVE_AI_API_KEY is required to index embeddings.",
      },
      { status: 503 },
    );
  }
  const body = await request.json().catch(() => null);
  const parsed = reindexSchema.safeParse(body);
  if (!parsed.success) {
    return Response.json(
      { error: "validation", message: "workspaceSlug is required." },
      { status: 400 },
    );
  }
  const authResult = await authorizeAgentRequest(parsed.data.workspaceSlug);
  if (!authResult.ok) {
    return authResult.response;
  }
  const { workspace } = authResult;
  const [entitlements, allowed] = await Promise.all([
    getWorkspaceEntitlements(workspace.id),
    hasWorkspacePermission(workspace.id, "organization", "update"),
  ]);
  if (!entitlements.limits.allowRag) {
    return Response.json(
      { error: "plan_required", message: "Hybrid RAG requires the Pro plan." },
      { status: 403 },
    );
  }
  if (!allowed) {
    return Response.json(
      {
        error: "forbidden",
        message: "Only workspace owners or admins can sync the RAG index.",
      },
      { status: 403 },
    );
  }

  try {
    const result = await syncWorkspaceEmbeddings({
      organizationId: workspace.id,
      workspaceSlug: workspace.slug,
      limitPerType: 100,
    });
    return Response.json({ ok: true, ...result });
  } catch (error) {
    console.error("[ai-rag] reindex failed", error);
    return Response.json(
      {
        error: "failed",
        message:
          "Embedding sync failed. Confirm pgvector migration 0014 is applied.",
      },
      { status: 500 },
    );
  }
}
