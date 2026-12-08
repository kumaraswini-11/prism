import "server-only";

import { eq } from "drizzle-orm";
import type { Route } from "next";
import { headers } from "next/headers";
import { notFound } from "next/navigation";
import { cache } from "react";

import { requireSession } from "@/data/auth";
import { db } from "@/db";
import { team } from "@/db/schema";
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
    // null cases. Server-class failures — database down, network failure —
    // must not masquerade as "workspace doesn't exist": rethrow so the
    // error boundary shows an honest failure instead of a lying 404.
    const status = (error as { status?: number })?.status;
    if (typeof status === "number" && status >= 500) {
      throw error;
    }
    if (!(error instanceof Error) || typeof status !== "number") {
      throw error;
    }
    return null;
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

// Teams of a workspace — direct typed read. The plugin owns team writes;
// reading for display after requireWorkspaceAccess has established
// membership needs no second authorization pass.
export const getWorkspaceTeams = cache(async (organizationId: string) => {
  return db
    .select({
      id: team.id,
      name: team.name,
      memberCount: team.memberCount,
    })
    .from(team)
    .where(eq(team.organizationId, organizationId))
    .orderBy(team.createdAt);
});
