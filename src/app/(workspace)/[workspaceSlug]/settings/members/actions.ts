"use server";

import { headers } from "next/headers";

import { writeAuditEventSafely } from "@/data/audit";
import {
  assertPendingInvitationInWorkspace,
  getPendingInvitations,
  getWorkspaceMembers,
  runWorkspaceAction,
} from "@/data/workspace";
import {
  memberRoleSchema,
  resendInvitationSchema,
} from "@/features/settings/schemas";
import { actionError, validationFailure } from "@/lib/action-helpers";
import { auth } from "@/lib/auth";
import { idSchema } from "@/lib/validation";

export async function updateMemberRoleAction(slug: string, values: unknown) {
  const parsed = memberRoleSchema.safeParse(values);
  if (!parsed.success) {
    return validationFailure(parsed.error, "Choose a valid member and role.");
  }
  return runWorkspaceAction(
    slug,
    { member: ["update"] },
    async ({ workspace, session }) => {
      const members = await getWorkspaceMembers(workspace.id);
      const target = members.find((row) => row.id === parsed.data.memberId);
      if (!target) {
        return actionError(
          "not_found",
          "That member does not belong to this workspace.",
        );
      }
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
      return { ok: true as const };
    },
  );
}

export async function removeMemberAction(
  slug: string,
  memberIdOrEmail: unknown,
) {
  const parsedId = idSchema.safeParse(memberIdOrEmail);
  if (!parsedId.success) {
    return actionError("validation", "Missing member.");
  }
  return runWorkspaceAction(
    slug,
    { member: ["delete"] },
    async ({ workspace, session }) => {
      const members = await getWorkspaceMembers(workspace.id);
      const target = members.find(
        (row) => row.id === parsedId.data || row.email === parsedId.data,
      );
      if (!target) {
        return actionError(
          "not_found",
          "That member does not belong to this workspace.",
        );
      }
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
      return { ok: true as const };
    },
  );
}

export async function cancelInvitationAction(
  slug: string,
  invitationId: unknown,
) {
  const parsedId = idSchema.safeParse(invitationId);
  if (!parsedId.success) {
    return actionError("validation", "Missing invitation.");
  }
  return runWorkspaceAction(
    slug,
    { invitation: ["cancel"] },
    async ({ workspace }) => {
      await assertPendingInvitationInWorkspace(workspace.id, parsedId.data);
      await auth.api.cancelInvitation({
        headers: await headers(),
        body: { invitationId: parsedId.data },
      });
      return { ok: true as const };
    },
  );
}

// Resend is deliberately createInvitation + resend:true — better-auth 1.7.x
// has no dedicated resend endpoint (spec 005 dist-verified fact).
// Always re-resolve the pending invitation from DB so client input can never
// spoof the audited invitationId, email, or role.
export async function resendInvitationAction(slug: string, values: unknown) {
  const parsed = resendInvitationSchema.safeParse(values);
  if (!parsed.success) {
    return validationFailure(parsed.error, "Missing invitation details.");
  }
  return runWorkspaceAction(
    slug,
    { invitation: ["create"] },
    async ({ workspace, session }) => {
      const invitations = await getPendingInvitations(workspace.id);
      const existing = invitations.find(
        (row) =>
          row.id === parsed.data.invitationId && row.status === "pending",
      );
      if (!existing) {
        return actionError(
          "not_found",
          "That pending invitation does not exist.",
        );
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
      return { ok: true as const };
    },
  );
}
