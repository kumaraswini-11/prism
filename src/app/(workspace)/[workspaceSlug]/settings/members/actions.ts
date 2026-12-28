"use server";

import { revalidatePath } from "next/cache";
import { headers } from "next/headers";

import { writeAuditEventSafely } from "@/data/audit";
import {
  assertPendingInvitationInWorkspace,
  getPendingInvitations,
  getWorkspaceMembers,
  requireWorkspacePermission,
  toActionError,
} from "@/data/workspace";
import {
  memberRoleSchema,
  resendInvitationSchema,
} from "@/features/settings/schemas";
import { auth } from "@/lib/auth";
import { idSchema } from "@/lib/validation";

export async function updateMemberRoleAction(slug: string, values: unknown) {
  const parsed = memberRoleSchema.safeParse(values);
  if (!parsed.success) return { error: "Choose a valid member and role." };
  try {
    const { workspace, session } = await requireWorkspacePermission(slug, {
      member: ["update"],
    });
    const members = await getWorkspaceMembers(workspace.id);
    const target = members.find((row) => row.id === parsed.data.memberId);
    if (!target)
      return { error: "That member does not belong to this workspace." };
    const previousRole = target.role;
    await auth.api.updateMemberRole({
      headers: await headers(),
      body: {
        memberId: parsed.data.memberId,
        role: parsed.data.role,
        organizationId: workspace.id,
      },
    });
    await writeAuditEventSafely({
      organizationId: workspace.id,
      actorId: session.user.id,
      action: "member.role_changed",
      entityType: "member",
      entityId: parsed.data.memberId,
      metadata: { from: previousRole, to: parsed.data.role },
    });
    revalidatePath(`/${workspace.slug}`, "layout");
    return { ok: true as const };
  } catch (error) {
    return toActionError(error);
  }
}

export async function removeMemberAction(
  slug: string,
  memberIdOrEmail: unknown,
) {
  const parsedId = idSchema.safeParse(memberIdOrEmail);
  if (!parsedId.success) return { error: "Missing member." };
  try {
    const { workspace, session } = await requireWorkspacePermission(slug, {
      member: ["delete"],
    });
    const members = await getWorkspaceMembers(workspace.id);
    const target = members.find(
      (row) => row.id === parsedId.data || row.email === parsedId.data,
    );
    if (!target)
      return { error: "That member does not belong to this workspace." };
    await auth.api.removeMember({
      headers: await headers(),
      body: { memberIdOrEmail: target.id, organizationId: workspace.id },
    });
    await writeAuditEventSafely({
      organizationId: workspace.id,
      actorId: session.user.id,
      action: "member.removed",
      entityType: "member",
      entityId: target.id,
      metadata: { userName: target.name },
    });
    revalidatePath(`/${workspace.slug}`, "layout");
    return { ok: true as const };
  } catch (error) {
    return toActionError(error);
  }
}

export async function cancelInvitationAction(
  slug: string,
  invitationId: unknown,
) {
  const parsedId = idSchema.safeParse(invitationId);
  if (!parsedId.success) return { error: "Missing invitation." };
  try {
    const { workspace } = await requireWorkspacePermission(slug, {
      invitation: ["cancel"],
    });
    await assertPendingInvitationInWorkspace(workspace.id, parsedId.data);
    await auth.api.cancelInvitation({
      headers: await headers(),
      body: { invitationId: parsedId.data },
    });
    revalidatePath(`/${workspace.slug}`, "layout");
    return { ok: true as const };
  } catch (error) {
    return toActionError(error);
  }
}

// Resend is deliberately createInvitation + resend:true — better-auth 1.7.x
// has no dedicated resend endpoint (spec 005 dist-verified fact).
// Always re-resolve the pending invitation from DB so client input can never
// spoof the audited invitationId, email, or role.
export async function resendInvitationAction(slug: string, values: unknown) {
  const parsed = resendInvitationSchema.safeParse(values);
  if (!parsed.success) return { error: "Missing invitation details." };
  try {
    const { workspace, session } = await requireWorkspacePermission(slug, {
      invitation: ["create"],
    });
    const invitations = await getPendingInvitations(workspace.id);
    const existing = invitations.find(
      (row) => row.id === parsed.data.invitationId && row.status === "pending",
    );
    if (!existing) {
      return { error: "That pending invitation does not exist." };
    }
    const role = existing.role === "admin" ? "admin" : "member";
    await auth.api.createInvitation({
      headers: await headers(),
      body: {
        email: existing.email,
        role,
        organizationId: workspace.id,
        resend: true,
      },
    });
    await writeAuditEventSafely({
      organizationId: workspace.id,
      actorId: session.user.id,
      action: "member.invitation_resent",
      entityType: "invitation",
      entityId: existing.id,
      metadata: { role },
    });
    revalidatePath(`/${workspace.slug}`, "layout");
    return { ok: true as const };
  } catch (error) {
    return toActionError(error);
  }
}
