"use server";

import { headers } from "next/headers";

import { updateTeamVisualIdentity } from "@/data/team-writes";
import { runWorkspaceAction } from "@/data/workspace";
import { createTeamSchema } from "@/features/team/schemas";
import { validationFailure } from "@/lib/action-helpers";
import { auth } from "@/lib/auth";

// Team creation is plugin-owned but must go through a server action: the
// client endpoint falls back to the session's ACTIVE organization when no
// organizationId is passed, and this app routes by URL — active org and
// URL workspace are not the same thing. The action is the only place the
// workspace is re-resolved from the slug and passed explicitly. The
// plugin's own endpoint enforces team:create again — belt and braces,
// both server-side.
export async function createTeamAction(slug: string, values: unknown) {
  const parsed = createTeamSchema.safeParse(values);
  if (!parsed.success) {
    return validationFailure(parsed.error);
  }
  return runWorkspaceAction(
    slug,
    { team: ["create"] },
    async ({ workspace, session }) => {
      const requestHeaders = await headers();
      const created = await auth.api.createTeam({
        headers: requestHeaders,
        body: { name: parsed.data.name, organizationId: workspace.id },
      });
      // You belong to the team you create — the plugin only grants that
      // membership on its org-creation default-team path, never for
      // standalone createTeam. A failure here must not fail the action — the
      // team already exists, and membership is repairable.
      try {
        await auth.api.addTeamMember({
          headers: requestHeaders,
          body: {
            teamId: created.id,
            userId: session.user.id,
            organizationId: workspace.id,
          },
        });
      } catch (error) {
        console.error("[team] creator membership failed", created.id, error);
      }
      // The bootstrap hook has landed by the time the plugin endpoint resolves
      // (it awaits organizationHooks), so the domain row exists for this write.
      if (parsed.data.icon || parsed.data.color) {
        await updateTeamVisualIdentity({
          organizationId: workspace.id,
          teamId: created.id,
          actorId: session.user.id,
          icon: parsed.data.icon ?? null,
          color: parsed.data.color ?? null,
        });
      }
      return { ok: true as const };
    },
  );
}
