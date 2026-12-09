"use server";

import { refresh } from "next/cache";
import { headers } from "next/headers";
import { z } from "zod";

import { requireWorkspacePermission, toActionError } from "@/data/workspace";
import { createTeamSchema } from "@/features/team/schemas";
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
    const flattened = z.flattenError(parsed.error);
    return {
      error: "Check the highlighted fields.",
      fieldErrors: flattened.fieldErrors,
    };
  }
  try {
    const { workspace } = await requireWorkspacePermission(slug, {
      team: ["create"],
    });
    await auth.api.createTeam({
      headers: await headers(),
      body: { name: parsed.data.name, organizationId: workspace.id },
    });
    refresh();
    return { ok: true as const };
  } catch (error) {
    return toActionError(error);
  }
}
