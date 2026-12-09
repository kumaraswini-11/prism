import "server-only";

import { and, count, eq } from "drizzle-orm";
import { cache } from "react";

import { db } from "@/db";
import { issue, team, teamSettings } from "@/db/schema";

// Teams of a workspace, joined with their domain half. The key is what
// makes ENG-123 identifiers possible — a team row alone cannot render its
// own issues' identifiers, so the join is the canonical read shape.
export const getWorkspaceTeams = cache(async (organizationId: string) => {
  return db
    .select({
      id: team.id,
      name: team.name,
      key: teamSettings.key,
      memberCount: team.memberCount,
    })
    .from(team)
    .innerJoin(teamSettings, eq(teamSettings.teamId, team.id))
    .where(eq(team.organizationId, organizationId))
    .orderBy(team.createdAt);
});

// Team resolution by URL key. Returns null for a missing team — the page
// decides notFound(), because resolution is scoped to a workspace the
// caller already authorized.
export const requireTeamByKey = cache(
  async (organizationId: string, key: string) => {
    const rows = await db
      .select({
        id: team.id,
        name: team.name,
        key: teamSettings.key,
      })
      .from(team)
      .innerJoin(teamSettings, eq(teamSettings.teamId, team.id))
      .where(
        and(
          eq(teamSettings.organizationId, organizationId),
          eq(teamSettings.key, key.toUpperCase()),
        ),
      )
      .limit(1);
    return rows[0] ?? null;
  },
);

// The delete guard: a team that still has issues must not be removable,
// because removal cascades team_member rows and orphaned issues would lose
// their numbering context. The composite foreign key already blocks this at
// the database — the count exists so the hook can refuse with an honest
// message instead of a raw constraint error.
export async function countTeamIssues(teamId: string): Promise<number> {
  const rows = await db
    .select({ value: count() })
    .from(issue)
    .where(eq(issue.teamId, teamId));
  return rows[0]?.value ?? 0;
}
