"use server";

import { revalidatePath } from "next/cache";
import { headers } from "next/headers";

import { writeAuditEventSafely } from "@/data/audit";
import { requireSession } from "@/data/auth";
import { PermissionDeniedError } from "@/data/errors";
import {
  getMemberRole,
  getWorkspaceMembers,
  requireWorkspaceAccess,
  runWorkspaceAction,
  toActionError,
} from "@/data/workspace";
import { updateWorkspaceSchema } from "@/features/settings/schemas";
import { actionError, validationFailure } from "@/lib/action-helpers";
import { auth } from "@/lib/auth";
import { hasRole } from "@/lib/permissions";

export async function updateWorkspaceAction(slug: string, values: unknown) {
  const parsed = updateWorkspaceSchema.safeParse(values);
  if (!parsed.success) return validationFailure(parsed.error);
  return runWorkspaceAction(
    slug,
    { organization: ["update"] },
    async ({ workspace }) => {
      await auth.api.updateOrganization({
        headers: await headers(),
        body: {
          organizationId: workspace.id,
          data: { name: parsed.data.name, slug: parsed.data.slug },
        },
      });
      // A slug change invalidates the URL this action is rendering under; the
      // client navigates to the new slug instead of refreshing the old one.
      if (parsed.data.slug === workspace.slug) {
        revalidatePath(`/${workspace.slug}`, "layout");
      }
      return { ok: true as const, slug: parsed.data.slug };
    },
    { revalidate: false },
  );
}

export async function leaveWorkspaceAction(slug: string) {
  try {
    const workspace = await requireWorkspaceAccess(slug);
    const session = await requireSession();
    const role = await getMemberRole(workspace.id, session.user.id);
    if (hasRole(role, "owner")) {
      throw new PermissionDeniedError(
        "Owners cannot leave from settings. Transfer ownership or delete the workspace instead.",
      );
    }
    const members = await getWorkspaceMembers(workspace.id);
    const membership = members.find((row) => row.userId === session.user.id);
    await auth.api.leaveOrganization({
      headers: await headers(),
      body: { organizationId: workspace.id },
    });
    await writeAuditEventSafely({
      organizationId: workspace.id,
      actorId: session.user.id,
      action: "member.removed",
      entityType: "member",
      entityId: membership?.id ?? session.user.id,
      metadata: { self: true, userName: session.user.name },
    });
    return { ok: true as const };
  } catch (error) {
    return toActionError(error);
  }
}

export async function deleteWorkspaceAction(
  slug: string,
  confirmation: unknown,
) {
  return runWorkspaceAction(
    slug,
    { organization: ["delete"] },
    async ({ workspace }) => {
      if (confirmation !== workspace.name) {
        return actionError(
          "validation",
          "Type the workspace name exactly to confirm deletion.",
        );
      }
      await auth.api.deleteOrganization({
        headers: await headers(),
        body: { organizationId: workspace.id },
      });
      return { ok: true as const };
    },
    { revalidate: false },
  );
}
