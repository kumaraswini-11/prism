import "server-only";

import { and, count, eq, inArray, isNull } from "drizzle-orm";
import { cache } from "react";

import { db } from "@/db";
import { issue, team, teamMember, teamSettings, user } from "@/db/schema";

// Teams of a workspace, joined with their domain half. Archived teams stay
// resolvable by direct URL but leave navigation, pickers, and creation flows.
export const getWorkspaceTeams = cache(async (organizationId: string) => {
  return db
    .select({
      id: team.id,
      name: team.name,
      key: teamSettings.key,
      memberCount: team.memberCount,
      icon: teamSettings.icon,
      color: teamSettings.color,
    })
    .from(team)
    .innerJoin(teamSettings, eq(teamSettings.teamId, team.id))
    .where(
      and(
        eq(team.organizationId, organizationId),
        isNull(teamSettings.archivedAt),
      ),
    )
    .orderBy(team.createdAt);
});

// Team resolution by URL key. Archived teams deliberately resolve here —
// archive removes a team from active navigation, never its history.
export const getTeamByKey = cache(
  async (organizationId: string, key: string) => {
    const rows = await db
      .select({
        id: team.id,
        name: team.name,
        key: teamSettings.key,
        icon: teamSettings.icon,
        color: teamSettings.color,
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

// One team's settings read model for the drilldown. The index needs every
// team; an object page should not pay for every membership row in the
// workspace just to render one team.
export const getWorkspaceTeamSettingsByKey = cache(
  async (organizationId: string, key: string) => {
    const rows = await db
      .select({
        id: team.id,
        name: team.name,
        key: teamSettings.key,
        memberCount: team.memberCount,
        icon: teamSettings.icon,
        color: teamSettings.color,
        archivedAt: teamSettings.archivedAt,
        cycleCadenceWeeks: teamSettings.cycleCadenceWeeks,
        cycleAutoCreate: teamSettings.cycleAutoCreate,
      })
      .from(team)
      .innerJoin(teamSettings, eq(teamSettings.teamId, team.id))
      .where(
        and(
          eq(team.organizationId, organizationId),
          eq(teamSettings.key, key.toUpperCase()),
        ),
      )
      .limit(1);
    const row = rows[0];
    if (!row) return null;
    const [issueCounts, memberships] = await Promise.all([
      db.select({ value: count() }).from(issue).where(eq(issue.teamId, row.id)),
      db
        .select({
          id: teamMember.id,
          teamId: teamMember.teamId,
          userId: teamMember.userId,
          name: user.name,
          email: user.email,
          image: user.image,
        })
        .from(teamMember)
        .innerJoin(user, eq(user.id, teamMember.userId))
        .where(eq(teamMember.teamId, row.id)),
    ]);
    return {
      ...row,
      issueCount: issueCounts[0]?.value ?? 0,
      members: memberships,
    };
  },
);

export const countWorkspaceTeams = cache(async (organizationId: string) => {
  const rows = await db
    .select({ value: count() })
    .from(team)
    .where(eq(team.organizationId, organizationId));
  return rows[0]?.value ?? 0;
});

// Human-readable context captured at the time of a membership audit event.
// Names can change later; audit metadata preserves what the administrator saw.
export async function getTeamMembershipAuditContext(
  organizationId: string,
  teamId: string,
  userId: string,
) {
  const [teamRows, userRows] = await Promise.all([
    db
      .select({ name: team.name })
      .from(team)
      .where(and(eq(team.id, teamId), eq(team.organizationId, organizationId)))
      .limit(1),
    db
      .select({ name: user.name })
      .from(user)
      .where(eq(user.id, userId))
      .limit(1),
  ]);
  return { teamName: teamRows[0]?.name, userName: userRows[0]?.name };
}

export async function countTeamIssues(teamId: string): Promise<number> {
  const rows = await db
    .select({ value: count() })
    .from(issue)
    .where(eq(issue.teamId, teamId));
  return rows[0]?.value ?? 0;
}

// The teams-index settings read model: active and archived teams, domain
// settings, and issue counts for honest lifecycle display. Membership rows
// are loaded only by the single-team drilldown, not multiplied across the index.
export const getWorkspaceTeamSettings = cache(
  async (organizationId: string) => {
    const teams = await db
      .select({
        id: team.id,
        name: team.name,
        key: teamSettings.key,
        memberCount: team.memberCount,
        icon: teamSettings.icon,
        color: teamSettings.color,
        archivedAt: teamSettings.archivedAt,
        cycleCadenceWeeks: teamSettings.cycleCadenceWeeks,
        cycleAutoCreate: teamSettings.cycleAutoCreate,
      })
      .from(team)
      .innerJoin(teamSettings, eq(teamSettings.teamId, team.id))
      .where(eq(team.organizationId, organizationId))
      .orderBy(team.createdAt);
    if (teams.length === 0) {
      return [];
    }
    const teamIds = teams.map((row) => row.id);
    const issueCounts = await db
      .select({ teamId: issue.teamId, value: count() })
      .from(issue)
      .where(inArray(issue.teamId, teamIds))
      .groupBy(issue.teamId);
    const countByTeam = new Map(
      issueCounts.map((row) => [row.teamId, row.value]),
    );
    return teams.map((row) => ({
      ...row,
      issueCount: countByTeam.get(row.id) ?? 0,
    }));
  },
);
