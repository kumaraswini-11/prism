import "server-only";

import { and, asc, count, desc, eq, inArray, sql } from "drizzle-orm";
import { cache } from "react";

import { sliceWindow } from "@/data/_guards";
import { db } from "@/db";
import { cycle, issue, team, teamSettings, workflowState } from "@/db/schema";
import { todayIso } from "@/lib/date";

// ---------------------------------------------------------------------------
// Reads
// ---------------------------------------------------------------------------

// Cycle dates are plain `date` columns in string mode — 'yyyy-mm-dd' with no
// timezone ever entering the arithmetic (spec 005). Every helper here treats
// them as UTC-midnight strings, never local time.

export const getTeamCycles = cache(
  async (organizationId: string, teamId: string, limit = 100) => {
    const rows = await db
      .select({
        id: cycle.id,
        number: cycle.number,
        name: cycle.name,
        startsOn: cycle.startsOn,
        endsOn: cycle.endsOn,
        status: cycle.status,
        createdAt: cycle.createdAt,
      })
      .from(cycle)
      .where(
        and(eq(cycle.organizationId, organizationId), eq(cycle.teamId, teamId)),
      )
      .orderBy(desc(cycle.number))
      .limit(limit + 1);
    return sliceWindow(rows, limit);
  },
);

export const getCycleById = cache(
  async (organizationId: string, cycleId: string) => {
    const rows = await db
      .select()
      .from(cycle)
      .where(
        and(eq(cycle.organizationId, organizationId), eq(cycle.id, cycleId)),
      )
      .limit(1);
    return rows[0] ?? null;
  },
);

// The assignment pickers' source: active and upcoming cycles across the
// workspace, completed excluded — a closed timebox accepts no work (the
// write path rejects it; the picker simply never offers it).
export const getWorkspaceAssignableCycles = cache(
  async (organizationId: string) => {
    const rows = await db
      .select({
        id: cycle.id,
        teamId: cycle.teamId,
        number: cycle.number,
        name: cycle.name,
        startsOn: cycle.startsOn,
        endsOn: cycle.endsOn,
        status: cycle.status,
      })
      .from(cycle)
      .where(
        and(
          eq(cycle.organizationId, organizationId),
          inArray(cycle.status, ["active", "upcoming"]),
        ),
      )
      .orderBy(asc(cycle.startsOn));
    return rows;
  },
);

// Progress is computed, never stored (the project discipline applied to
// cycles): done/total by count, keyed off the state category — never the
// name. Canceled work still counts toward the total honestly: it was
// committed scope when the cycle was planned.
export const getTeamCycleProgress = cache(
  async (organizationId: string, teamId: string) => {
    const rows = await db
      .select({
        cycleId: issue.cycleId,
        total: count(issue.id),
        done: count(
          sql`case when ${workflowState.category} = 'completed' then 1 end`,
        ),
      })
      .from(issue)
      .innerJoin(
        workflowState,
        and(
          eq(workflowState.id, issue.stateId),
          eq(workflowState.teamId, issue.teamId),
        ),
      )
      .where(
        and(
          eq(issue.organizationId, organizationId),
          eq(issue.teamId, teamId),
          sql`${issue.cycleId} is not null`,
        ),
      )
      .groupBy(issue.cycleId);
    return new Map(
      rows.map((row) => [
        row.cycleId as string,
        { total: row.total, done: row.done },
      ]),
    );
  },
);

// Workspace-home active-cycle window. The read is capped at the query edge
// and progress is aggregated only for the visible rows — a dashboard must
// never walk every team or every cycle issue to render its mirror.
export const getWorkspaceActiveCycleWindow = cache(
  async (organizationId: string, limit = 6) => {
    const rows = await db
      .select({
        id: cycle.id,
        teamId: cycle.teamId,
        teamName: team.name,
        teamKey: teamSettings.key,
        number: cycle.number,
        name: cycle.name,
        startsOn: cycle.startsOn,
        endsOn: cycle.endsOn,
        status: cycle.status,
      })
      .from(cycle)
      .innerJoin(team, eq(team.id, cycle.teamId))
      .innerJoin(teamSettings, eq(teamSettings.teamId, cycle.teamId))
      .where(
        and(
          eq(cycle.organizationId, organizationId),
          eq(cycle.status, "active"),
        ),
      )
      .orderBy(asc(team.name))
      .limit(limit + 1);

    const visible = rows.slice(0, limit);
    if (visible.length === 0) {
      return { items: [], hasMore: false };
    }
    const cycleIds = visible.map((row) => row.id);
    const progressRows = await db
      .select({
        cycleId: issue.cycleId,
        total: count(issue.id),
        done: count(
          sql`case when ${workflowState.category} = 'completed' then 1 end`,
        ),
      })
      .from(issue)
      .innerJoin(
        workflowState,
        and(
          eq(workflowState.id, issue.stateId),
          eq(workflowState.teamId, issue.teamId),
        ),
      )
      .where(
        and(
          eq(issue.organizationId, organizationId),
          inArray(issue.cycleId, cycleIds),
        ),
      )
      .groupBy(issue.cycleId);
    const progressByCycle = new Map(
      progressRows.map((row) => [
        row.cycleId,
        { total: row.total, done: row.done },
      ]),
    );

    return {
      items: visible.map((row) => ({
        ...row,
        displayName: cycleDisplayName(row),
        isOverdue: isCycleOverdue(row),
        daysRemaining: cycleDaysRemaining(row),
        progress: progressByCycle.get(row.id) ?? { total: 0, done: 0 },
      })),
      hasMore: rows.length > limit,
    };
  },
);

// Display name — "Sprint 14" when custom-named, "Cycle 14" otherwise. One
// source of truth: every surface derives through this.
export function cycleDisplayName(c: {
  number: number;
  name: string | null;
}): string {
  return c.name ? `${c.name} ${c.number}` : `Cycle ${c.number}`;
}

// Read-only overdue detection (spec 005): an active cycle past its end date
// is a display concern, never a mutation trigger.
export function isCycleOverdue(c: { status: string; endsOn: string }): boolean {
  return c.status === "active" && c.endsOn < todayIso();
}

export function cycleDaysRemaining(c: { endsOn: string }): number {
  const ms =
    new Date(`${c.endsOn}T00:00:00Z`).getTime() -
    new Date(`${todayIso()}T00:00:00Z`).getTime();
  return Math.round(ms / 86_400_000);
}
