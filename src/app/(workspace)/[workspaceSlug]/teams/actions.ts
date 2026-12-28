"use server";

import { revalidatePath } from "next/cache";
import { headers } from "next/headers";
import { z } from "zod";

import { createSavedView, deleteSavedView } from "@/data/saved-view";
import { updateTeamVisualIdentity } from "@/data/team-writes";
import { requireWorkspacePermission, toActionError } from "@/data/workspace";
import {
  normalizeForSerialization,
  parseIssueFilters,
  serializeFilters,
} from "@/features/issue/filter-params";
import { createTeamSchema } from "@/features/team/schemas";
import { validationFailure } from "@/lib/action-helpers";
import { auth } from "@/lib/auth";
import { idSchema, savedViewQuerySchema } from "@/lib/validation";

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
  try {
    const { workspace, session } = await requireWorkspacePermission(slug, {
      team: ["create"],
    });
    const created = await auth.api.createTeam({
      headers: await headers(),
      body: { name: parsed.data.name, organizationId: workspace.id },
    });
    // You belong to the team you create — the plugin only grants that
    // membership on its org-creation default-team path, never for
    // standalone createTeam. The endpoint is the plugin-native write:
    // membership key, member count, and permission checks all stay in
    // plugin ownership. A failure here must not fail the action — the
    // team already exists, and membership is repairable.
    try {
      await auth.api.addTeamMember({
        headers: await headers(),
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
    revalidatePath(`/${workspace.slug}`, "layout");
    return { ok: true as const };
  } catch (error) {
    return toActionError(error);
  }
}

const saveViewSchema = z.object({
  teamId: idSchema,
  name: z.string().trim().min(1).max(60),
  query: savedViewQuerySchema,
});

// Canonicalize the saved query through the exact URL filter parsers so
// arbitrary paths/schemes/unknown params can never be persisted or linked.
function canonicalizeViewQuery(rawQuery: string): string | null {
  const params = new URLSearchParams(rawQuery.slice(1));
  const record: Record<string, string | string[] | undefined> = {};
  for (const key of new Set(params.keys())) {
    const all = params.getAll(key);
    record[key] = all.length > 1 ? all : all[0];
  }
  const canonical = serializeFilters(
    normalizeForSerialization(parseIssueFilters(record)),
  );
  return canonical.startsWith("?") ? canonical : null;
}

// Saved views are workspace-shared by v1 decision — creation follows the
// same permission as updating the team itself.
export async function saveViewAction(slug: string, values: unknown) {
  const parsed = saveViewSchema.safeParse(values);
  if (!parsed.success) {
    return { error: "A view needs a valid name and filter query." };
  }
  const canonicalQuery = canonicalizeViewQuery(parsed.data.query);
  if (!canonicalQuery) {
    return { error: "Apply at least one valid filter before saving a view." };
  }
  try {
    const { workspace, session } = await requireWorkspacePermission(slug, {
      savedView: ["create"],
    });
    await createSavedView({
      organizationId: workspace.id,
      teamId: parsed.data.teamId,
      actorId: session.user.id,
      name: parsed.data.name,
      query: canonicalQuery,
    });
    revalidatePath(`/${workspace.slug}`, "layout");
    return { ok: true as const };
  } catch (error) {
    return toActionError(error);
  }
}

export async function deleteViewAction(slug: string, viewId: unknown) {
  const parsedId = idSchema.safeParse(viewId);
  if (!parsedId.success) {
    return { error: "Invalid view." };
  }
  try {
    const { workspace, session } = await requireWorkspacePermission(slug, {
      savedView: ["delete"],
    });
    await deleteSavedView({
      organizationId: workspace.id,
      actorId: session.user.id,
      viewId: parsedId.data,
    });
    revalidatePath(`/${workspace.slug}`, "layout");
    return { ok: true as const };
  } catch (error) {
    return toActionError(error);
  }
}
