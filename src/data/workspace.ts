import "server-only";

import { isAPIError } from "better-auth/api";
import { and, eq } from "drizzle-orm";
import type { Route } from "next";
import { headers } from "next/headers";
import { notFound } from "next/navigation";
import { cache } from "react";

import { requireSession } from "@/data/auth";
import { DomainValidationError, PermissionDeniedError } from "@/data/errors";
import { db } from "@/db";
import { member, user } from "@/db/schema";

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
  } catch {
    return [];
  }
});

// All workspaces the current user belongs to — feeds the switcher.
export const getUserWorkspaces = cache(async () => {
  try {
    return await auth.api.listOrganizations({
      headers: await headers(),
    });
  } catch {
    return [];
  }
});

export async function getWorkspaceDestination(): Promise<Route> {
  try {
    const organizations = await auth.api.listOrganizations({
      headers: await headers(),
    });
    const first = organizations[0];
    // The dynamic workspace route makes `/${string}` a valid Route under
    // typedRoutes — the cast is the documented narrowing, not a dodge.
    return first ? (`/${first.slug}` as Route) : "/onboarding";
  } catch {
    return "/onboarding";
  }
}

// Team reads live in data/team.ts — moved when team_settings gave teams
// their domain half.

// Maps known error types to action results; unknown errors rethrow — an
// unexpected failure must crash honestly, not masquerade as user error.
// Plugin API errors in the client class carry honest user-facing messages
// (rate limits, validation); server-class ones rethrow as unexpected.
export function toActionError(error: unknown): { error: string } {
  if (
    error instanceof PermissionDeniedError ||
    error instanceof DomainValidationError
  ) {
    return { error: error.message };
  }
  if (isAPIError(error) && error.statusCode < 500) {
    return { error: error.message };
  }
  throw error;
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
