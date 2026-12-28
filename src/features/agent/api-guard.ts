import "server-only";

import { getSession } from "@/data/auth";
import { getWorkspaceBySlug } from "@/data/workspace";

// Shared auth & tenancy guard for /api/agent/* route handlers.
// Returns JSON 401/403/404 instead of redirecting (unlike page actions).
export async function authorizeAgentRequest(workspaceSlug: string) {
  const session = await getSession();
  if (!session) {
    return {
      ok: false as const,
      response: Response.json(
        { error: "unauthorized", message: "Sign in to use Prism AI." },
        { status: 401 },
      ),
    };
  }
  const workspace = await getWorkspaceBySlug(workspaceSlug);
  if (!workspace) {
    return {
      ok: false as const,
      response: Response.json(
        { error: "not_found", message: "Workspace not found." },
        { status: 404 },
      ),
    };
  }
  return { ok: true as const, session, workspace };
}
