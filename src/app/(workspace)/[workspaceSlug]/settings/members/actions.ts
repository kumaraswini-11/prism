"use server";

import { refresh } from "next/cache";
import { headers } from "next/headers";

import { writeAuditEventSafely } from "@/data/audit";
import {
  getWorkspaceMembers,
  requireWorkspacePermission,
  toActionError,
} from "@/data/workspace";
import {
  memberRoleSchema,
  resendInvitationSchema,
} from "@/features/settings/schemas";
import { auth } from "@/lib/auth";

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
    refresh();
    return { ok: true as const };
  } catch (error) {
    return toActionError(error);
  }
}

export async function removeMemberAction(
  slug: string,
  memberIdOrEmail: string,
) {
  if (!memberIdOrEmail) return { error: "Missing member." };
  try {
    const { workspace, session } = await requireWorkspacePermission(slug, {
      member: ["delete"],
    });
    const members = await getWorkspaceMembers(workspace.id);
    const target = members.find(
      (row) => row.id === memberIdOrEmail || row.email === memberIdOrEmail,
    );
    if (!target)
      return { error: "That member does not belong to this workspace." };
    await auth.api.removeMember({
      headers: await headers(),
      body: { memberIdOrEmail, organizationId: workspace.id },
    });
    await writeAuditEventSafely({
      organizationId: workspace.id,
      actorId: session.user.id,
      action: "member.removed",
      entityType: "member",
      entityId: target.id,
      metadata: { userName: target.name, email: target.email },
    });
    refresh();
    return { ok: true as const };
  } catch (error) {
    return toActionError(error);
  }
}

export async function cancelInvitationAction(
  slug: string,
  invitationId: string,
) {
  if (!invitationId) return { error: "Missing invitation." };
  try {
    await requireWorkspacePermission(slug, { invitation: ["cancel"] });
    await auth.api.cancelInvitation({
      headers: await headers(),
      body: { invitationId },
    });
    refresh();
    return { ok: true as const };
  } catch (error) {
    return toActionError(error);
  }
}

// Resend is deliberately createInvitation + resend:true — better-auth 1.7.x
// has no dedicated resend endpoint (spec 005 dist-verified fact).
export async function resendInvitationAction(slug: string, values: unknown) {
  const parsed = resendInvitationSchema.safeParse(values);
  if (!parsed.success) return { error: "Missing invitation details." };
  try {
    const { workspace, session } = await requireWorkspacePermission(slug, {
      invitation: ["create"],
    });
    await auth.api.createInvitation({
      headers: await headers(),
      body: {
        email: parsed.data.email,
        role: parsed.data.role,
        organizationId: workspace.id,
        resend: true,
      },
    });
    // The plugin's resend branch reuses the invitation and sends mail without
    // firing afterCreateInvitation (verified in dist), so the membership audit
    // event lives here rather than in organizationHooks.
    await writeAuditEventSafely({
      organizationId: workspace.id,
      actorId: session.user.id,
      action: "member.invitation_resent",
      entityType: "invitation",
      entityId: parsed.data.invitationId,
      metadata: { email: parsed.data.email, role: parsed.data.role },
    });
    refresh();
    return { ok: true as const };
  } catch (error) {
    return toActionError(error);
  }
}
