import { getWorkspaceAiSettings } from "@/data/ai-usage";
import { getWorkspaceEntitlements } from "@/data/billing";
import { hasWorkspacePermission } from "@/data/workspace";
import { authorizeAgentRequest } from "@/features/agent/api-guard";
import { getAiModelId, isAiConfigured } from "@/features/agent/provider";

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
  const { workspace } = authResult;
  const [entitlements, settings, canManageBilling] = await Promise.all([
    getWorkspaceEntitlements(workspace.id),
    getWorkspaceAiSettings(workspace.id),
    hasWorkspacePermission(workspace.id, "organization", "update"),
  ]);

  return Response.json({
    configured: isAiConfigured(),
    modelFast: getAiModelId("fast"),
    aiEnabled: settings.aiEnabled,
    maxMode: settings.maxMode,
    allowVoice: settings.allowVoice && entitlements.limits.allowVoice,
    canManageBilling,
    entitlements: {
      planKey: entitlements.planKey,
      status: entitlements.status,
      limits: {
        monthlyAiCommands: entitlements.limits.monthlyAiCommands,
        allowAutoSafeMode: entitlements.limits.allowAutoSafeMode,
        allowVoice: entitlements.limits.allowVoice,
        allowRag: entitlements.limits.allowRag,
        maxThreads: entitlements.limits.maxThreads,
      },
      usage: entitlements.usage,
    },
  });
}
