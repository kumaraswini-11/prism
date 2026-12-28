"use server";

import { isAPIError } from "better-auth/api";
import { refresh } from "next/cache";
import { headers } from "next/headers";

import { writeAuditEventSafely } from "@/data/audit";
import { requireSession } from "@/data/auth";
import { toActionError } from "@/data/workspace";
import {
  changePasswordSchema,
  profileSchema,
  reauthenticateSchema,
} from "@/features/settings/schemas";
import { actionError, validationFailure } from "@/lib/action-helpers";
import { auth } from "@/lib/auth";
import { idSchema } from "@/lib/validation";

export async function updateProfileAction(values: unknown) {
  const parsed = profileSchema.safeParse(values);
  if (!parsed.success) {
    return validationFailure(parsed.error, "Enter a valid profile.");
  }
  try {
    const session = await requireSession();
    await auth.api.updateUser({
      headers: await headers(),
      body: { name: parsed.data.name },
    });
    await writeAuditEventSafely({
      actorId: session.user.id,
      action: "account.profile_updated",
      entityType: "user",
      entityId: session.user.id,
    });
    refresh();
    return { ok: true as const };
  } catch (error) {
    return toActionError(error);
  }
}

export async function changePasswordAction(values: unknown) {
  const parsed = changePasswordSchema.safeParse(values);
  if (!parsed.success) {
    return validationFailure(parsed.error, "Enter a valid password change.");
  }
  try {
    const session = await requireSession();
    await auth.api.changePassword({
      headers: await headers(),
      body: {
        currentPassword: parsed.data.currentPassword,
        newPassword: parsed.data.newPassword,
        revokeOtherSessions: true,
      },
    });
    await writeAuditEventSafely({
      actorId: session.user.id,
      action: "account.password_changed",
      entityType: "user",
      entityId: session.user.id,
    });
    refresh();
    return { ok: true as const };
  } catch (error) {
    return toActionError(error);
  }
}

export async function reauthenticateAccountAction(values: unknown) {
  const parsed = reauthenticateSchema.safeParse(values);
  if (!parsed.success) {
    return validationFailure(parsed.error, "Enter your current password.");
  }
  try {
    const session = await requireSession();
    if (session.user.twoFactorEnabled) {
      return actionError(
        "validation",
        "Multi-factor authentication is enabled. Use the full sign-in flow to refresh this session.",
      );
    }
    // Re-authentication is deliberately a real credential sign-in, not a
    // mutation of createdAt: Better Auth freshness means "the user recently
    // proved possession of these credentials", so the correct result is a
    // newly created session cookie.
    await auth.api.signInEmail({
      headers: await headers(),
      body: { email: session.user.email, password: parsed.data.password },
    });
    await writeAuditEventSafely({
      actorId: session.user.id,
      action: "account.reauthenticated",
      entityType: "user",
      entityId: session.user.id,
    });
    refresh();
    return { ok: true as const };
  } catch (error) {
    if (
      isAPIError(error) &&
      (error.body as { code?: string } | undefined)?.code ===
        "INVALID_EMAIL_OR_PASSWORD"
    ) {
      return actionError(
        "validation",
        "That password did not match this account.",
      );
    }
    return toActionError(error);
  }
}

export async function revokeSessionAction(sessionId: unknown) {
  const parsedId = idSchema.safeParse(sessionId);
  if (!parsedId.success) {
    return actionError("validation", "Missing session.");
  }
  try {
    const session = await requireSession();
    const requestHeaders = await headers();
    const sessions = await auth.api.listSessions({ headers: requestHeaders });
    const target = sessions.find((row) => row.id === parsedId.data);
    if (!target || target.token === session.session.token) {
      return actionError(
        "not_found",
        "That session is not available to revoke.",
      );
    }
    await auth.api.revokeSession({
      headers: requestHeaders,
      body: { token: target.token },
    });
    await writeAuditEventSafely({
      actorId: session.user.id,
      action: "account.session_revoked",
      entityType: "session",
      entityId: parsedId.data,
    });
    refresh();
    return { ok: true as const };
  } catch (error) {
    return toActionError(error);
  }
}

export async function revokeOtherSessionsAction() {
  try {
    const session = await requireSession();
    await auth.api.revokeOtherSessions({ headers: await headers() });
    await writeAuditEventSafely({
      actorId: session.user.id,
      action: "account.other_sessions_revoked",
      entityType: "user",
      entityId: session.user.id,
    });
    refresh();
    return { ok: true as const };
  } catch (error) {
    return toActionError(error);
  }
}
