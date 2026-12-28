import "server-only";

import { isAPIError } from "better-auth/api";
import { and, count, eq } from "drizzle-orm";
import type { Route } from "next";
import { revalidatePath } from "next/cache";
import { headers } from "next/headers";
import { notFound } from "next/navigation";
import { cache } from "react";

import { requireSession } from "@/data/auth";
import { DomainValidationError, PermissionDeniedError } from "@/data/errors";
import { db } from "@/db";
import { invitation, member, user } from "@/db/schema";
import {
  type ActionErrorCode,
  type ActionFailure,
  actionError,
} from "@/lib/action-helpers";

export { DomainValidationError, PermissionDeniedError };

import { auth } from "@/lib/auth";

// Resolve a workspace by URL slug with authorization in one step. The
// plugin's getFullOrganization is session-scoped: a non-member gets nothing,
// which is exactly the cross-tenant boundary we want — and it is enforced
// here, centrally, never re-implemented per page.
export const getWorkspaceBySlug = cache(async (slug: string) => {
  try {
    return await auth.api.getFullOrganization({
      query: { organizationSlug: slug },
      headers: await headers(),
    });
  } catch (error) {
    // Client-class API errors (not found, not a member) are the expected
    // null cases. APIError.status is the string name — the numeric code is
    // statusCode. Server-class failures — database down, network failure —
    // must not masquerade as "workspace doesn't exist": rethrow so the
    // error boundary shows an honest failure instead of a lying 404.
    if (isAPIError(error) && error.statusCode < 500) {
      return null;
    }
    throw error;
  }
});

// Pages and actions under /[workspaceSlug] call exactly this. notFound rather
// than a permission error: existence itself is not leaked to non-members.
export async function requireWorkspaceAccess(slug: string) {
  await requireSession();
  const workspace = await getWorkspaceBySlug(slug);
  if (!workspace) {
    notFound();
  }
  return workspace;
}

// Where authentication lands after sign-in/sign-up: the user's first
// workspace if one exists, onboarding otherwise. Centralized so the redirect
// logic lives in exactly one place.
// Pending invitations for the members settings — session-scoped server-side,
// so permission enforcement stays plugin-native.
export const getPendingInvitations = cache(async (organizationId: string) => {
  try {
    return await auth.api.listInvitations({
      query: { organizationId },
      headers: await headers(),
    });
  } catch (error) {
    if (isAPIError(error) && error.statusCode < 500) {
      return [];
    }
    throw error;
  }
});

// All workspaces the current user belongs to — feeds the switcher.
export const getUserWorkspaces = cache(async () => {
  try {
    return await auth.api.listOrganizations({
      headers: await headers(),
    });
  } catch (error) {
    // Only treat client-class auth errors (e.g., signed out) as empty.
    // Server-class failures must propagate so error boundaries show a
    // retryable failure instead of falsely sending users to /onboarding.
    if (isAPIError(error) && error.statusCode < 500) {
      return [];
    }
    throw error;
  }
});

export async function getWorkspaceDestination(): Promise<Route> {
  const organizations = await getUserWorkspaces();
  const first = organizations[0];
  // The dynamic workspace route makes `/${string}` a valid Route under
  // typedRoutes — the cast is the documented narrowing, not a dodge.
  return first ? (`/${first.slug}` as Route) : "/onboarding";
}

// Confirms a pending invitation belongs to this workspace before delegating
// to plugin endpoints that only accept invitationId.
export async function assertPendingInvitationInWorkspace(
  organizationId: string,
  invitationId: string,
) {
  const rows = await db
    .select({ id: invitation.id })
    .from(invitation)
    .where(
      and(
        eq(invitation.id, invitationId),
        eq(invitation.organizationId, organizationId),
        eq(invitation.status, "pending"),
      ),
    )
    .limit(1);
  if (!rows[0]) {
    throw new DomainValidationError("That pending invitation does not exist.");
  }
}

// Accurate workspace member count without getFullOrganization's member cap.
export const countWorkspaceMembers = cache(async (organizationId: string) => {
  const rows = await db
    .select({ value: count() })
    .from(member)
    .where(eq(member.organizationId, organizationId));
  return rows[0]?.value ?? 0;
});

// Team reads live in data/team.ts — moved when team_settings gave teams
// their domain half.

function apiStatusToActionCode(statusCode: number): ActionErrorCode {
  switch (statusCode) {
    case 403:
      return "forbidden";
    case 404:
      return "not_found";
    case 409:
      return "conflict";
    case 429:
      return "rate_limited";
    default:
      return "bad_request";
  }
}

// Maps known error types to structured action results; unknown errors rethrow
// — an unexpected failure must crash honestly, not masquerade as user error.
// Plugin API errors in the client class carry honest user-facing messages
// (rate limits, validation); server-class ones rethrow as unexpected.
export function toActionError(error: unknown): ActionFailure {
  if (error instanceof PermissionDeniedError) {
    return actionError("forbidden", error.message);
  }
  if (error instanceof DomainValidationError) {
    return actionError("validation", error.message);
  }
  if (isAPIError(error) && error.statusCode < 500) {
    return actionError(apiStatusToActionCode(error.statusCode), error.message);
  }
  throw error;
}

// Shared authorization, error-mapping, and revalidation pipeline for
// workspace Server Actions. Keeps actions thin and ensures every mutation
// checks permissions against the URL-resolved organizationId.
export async function runWorkspaceAction<
  T extends { ok: true } | ActionFailure,
>(
  slug: string,
  permissions: Record<string, string[]>,
  handler: (ctx: {
    workspace: Awaited<ReturnType<typeof requireWorkspaceAccess>>;
    session: Awaited<ReturnType<typeof requireSession>>;
  }) => Promise<T>,
  options?: { revalidate?: boolean },
): Promise<T | ActionFailure> {
  try {
    const ctx = await requireWorkspacePermission(slug, permissions);
    const result = await handler(ctx);
    if (result.ok && options?.revalidate !== false) {
      revalidatePath(`/${ctx.workspace.slug}`, "layout");
    }
    return result;
  } catch (error) {
    return toActionError(error);
  }
}

// Workspace resolution plus a role check in one step — the only correct
// shape for domain actions. Two rules are structural, not optional:
//
// 1. organizationId is passed EXPLICITLY. Without it the endpoint falls
//    back to the session's active organization, and we route by URL — the
//    fallback would authorize against the wrong tenant.
// 2. Membership is established by requireWorkspaceAccess first, so a
//    non-member never reaches the permission endpoint with a valid object.
export async function requireWorkspacePermission(
  slug: string,
  permissions: Record<string, string[]>,
) {
  const session = await requireSession();
  const workspace = await requireWorkspaceAccess(slug);
  const result = await auth.api.hasPermission({
    headers: await headers(),
    body: { organizationId: workspace.id, permissions },
  });
  if (!result?.success) {
    throw new PermissionDeniedError();
  }
  return { workspace, session };
}

// Members of a workspace for pickers and permission-aware UI. Queried
// directly — never through getFullOrganization, whose member list is
// silently capped at membershipLimit (D12). Narrow display shape only.
export const getWorkspaceMembers = cache(async (organizationId: string) => {
  const rows = await db
    .select({
      id: member.id,
      userId: member.userId,
      name: user.name,
      email: user.email,
      image: user.image,
      role: member.role,
    })
    .from(member)
    .innerJoin(user, eq(user.id, member.userId))
    .where(eq(member.organizationId, organizationId))
    .orderBy(user.name);
  return rows;
});

// The current user's role in this workspace, or null when not a member.
// One narrow query — role-aware UI (hiding admin-only controls, never
// showing dead ones) must not pay for the full member list.
export const getMemberRole = cache(
  async (organizationId: string, userId: string) => {
    const rows = await db
      .select({ role: member.role })
      .from(member)
      .where(
        and(
          eq(member.organizationId, organizationId),
          eq(member.userId, userId),
        ),
      )
      .limit(1);
    return rows[0]?.role ?? null;
  },
);

const PERMISSION_SNAPSHOT_CHECKS = {
  organizationUpdate: ["organization", "update"],
  organizationDelete: ["organization", "delete"],
  memberUpdate: ["member", "update"],
  memberDelete: ["member", "delete"],
  invitationCreate: ["invitation", "create"],
  invitationCancel: ["invitation", "cancel"],
  teamCreate: ["team", "create"],
  teamUpdate: ["team", "update"],
  teamDelete: ["team", "delete"],
  labelCreate: ["label", "create"],
  labelUpdate: ["label", "update"],
  labelDelete: ["label", "delete"],
} as const satisfies Record<string, readonly [string, string]>;

export type WorkspacePermissionKey = keyof typeof PERMISSION_SNAPSHOT_CHECKS;
// Primitive permission check keyed by primitive arguments so React.cache can
// dedupe it across the sidebar, page, and settings read models in one render.
// UI capability checks use the same plugin endpoint as write authorization;
// role membership is never a substitute for capability.
export const hasWorkspacePermission = cache(
  async (organizationId: string, resource: string, action: string) => {
    try {
      const result = await auth.api.hasPermission({
        headers: await headers(),
        body: {
          organizationId,
          permissions: { [resource]: [action] },
        },
      });
      return result?.success === true;
    } catch (error) {
      if (isAPIError(error) && error.statusCode < 500) {
        return false;
      }
      throw error;
    }
  },
);

export async function hasAnyWorkspacePermission(
  organizationId: string,
  checks: readonly (readonly [string, string])[],
) {
  const results = await Promise.all(
    checks.map(([resource, action]) =>
      hasWorkspacePermission(organizationId, resource, action),
    ),
  );
  return results.some(Boolean);
}

export async function getWorkspacePermissions<K extends WorkspacePermissionKey>(
  organizationId: string,
  keys: readonly K[],
): Promise<Record<K, boolean>> {
  const entries = await Promise.all(
    keys.map(async (key) => {
      const [resource, action] = PERMISSION_SNAPSHOT_CHECKS[key];
      const allowed = await hasWorkspacePermission(
        organizationId,
        resource,
        action,
      );
      return [key, allowed] as const;
    }),
  );
  return Object.fromEntries(entries) as Record<K, boolean>;
}
