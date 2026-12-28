import "server-only";

import { and, asc, desc, eq, inArray, notInArray, sql } from "drizzle-orm";
import { cache } from "react";

import { sliceWindow } from "@/data/_guards";
import { db } from "@/db";
import {
  issue,
  issueLabel,
  label,
  teamSettings,
  user,
  workflowState,
} from "@/db/schema";
import { todayIso } from "@/lib/date";
import { PG_INT4_MAX } from "@/lib/validation";

// ---------------------------------------------------------------------------
// Reads
// ---------------------------------------------------------------------------

// Narrow row shape for lists — dense rows need state, assignee, and labels
// but never descriptions. Identifiers are computed (`key || '-' || number`),
// never stored, so a team key rename cannot corrupt history.
type IssueRow = {
  id: string;
  number: number;
  orderKey: string;
  teamKey: string;
  title: string;
  priority: number;
  estimate: number | null;
  dueDate: string | null;
  stateId: string;
  stateName: string;
  stateColor: string;
  stateCategory: string;
  assigneeId: string | null;
  assigneeName: string | null;
  assigneeImage: string | null;
  projectId: string | null;
  cycleId: string | null;
  parentId: string | null;
  updatedAt: Date;
};

function issueRowSelection() {
  return {
    id: issue.id,
    number: issue.number,
    orderKey: issue.orderKey,
    title: issue.title,
    priority: issue.priority,
    estimate: issue.estimate,
    dueDate: issue.dueDate,
    teamKey: teamSettings.key,
    stateId: issue.stateId,
    stateName: workflowState.name,
    stateColor: workflowState.color,
    stateCategory: workflowState.category,
    assigneeId: issue.assigneeId,
    assigneeName: user.name,
    assigneeImage: user.image,
    projectId: issue.projectId,
    cycleId: issue.cycleId,
    parentId: issue.parentId,
    updatedAt: issue.updatedAt,
  };
}

async function attachLabels<T extends { id: string }>(
  rows: T[],
): Promise<(T & { labels: { id: string; name: string; color: string }[] })[]> {
  if (rows.length === 0) {
    return rows.map((row) => ({ ...row, labels: [] }));
  }
  const rows2 = await db
    .select({
      issueId: issueLabel.issueId,
      id: label.id,
      name: label.name,
      color: label.color,
    })
    .from(issueLabel)
    .innerJoin(
      label,
      and(
        eq(label.id, issueLabel.labelId),
        eq(label.organizationId, issueLabel.organizationId),
      ),
    )
    .where(
      inArray(
        issueLabel.issueId,
        rows.map((row) => row.id),
      ),
    );
  const byIssue = new Map<
    string,
    { id: string; name: string; color: string }[]
  >();
  for (const row of rows2) {
    const list = byIssue.get(row.issueId) ?? [];
    list.push({ id: row.id, name: row.name, color: row.color });
    byIssue.set(row.issueId, list);
  }
  return rows.map((row) => ({ ...row, labels: byIssue.get(row.id) ?? [] }));
}

// A team's issues in manual order — (orderKey, number) is the one ordering
// the board and list share. Filters arrive already parsed from the URL
// contract; every clause is additive SQL, and label membership is an
// EXISTS against the join table rather than a join — one row per issue,
// never a fan-out a distinct would have to paper over.
export type TeamIssueFilters = {
  state?: string[] | null;
  assignee?: string[] | null;
  label?: string[] | null;
  priority?: number[] | null;
  project?: string | null;
  cycle?: string | null;
};

export const TEAM_ISSUE_WINDOW_DEFAULT = 50;
export const TEAM_ISSUE_WINDOW_MAX = 250;

// The scale answer is windowing, but never by trusting a hand-edited URL:
// 25 is the smallest useful operational window and 250 per state is an
// explicit escape hatch, not a default — the measured degradation band starts
// around 500 rendered rows total. Values outside the range clamp rather than
// failing — the URL is an input, not a trusted contract.
export function parseTeamIssueWindow(
  value: string | string[] | undefined,
): number {
  const raw = Array.isArray(value) ? value[0] : value;
  const parsed = Number(raw);
  if (!raw || !Number.isFinite(parsed)) {
    return TEAM_ISSUE_WINDOW_DEFAULT;
  }
  return Math.max(25, Math.min(TEAM_ISSUE_WINDOW_MAX, Math.floor(parsed)));
}

export const getTeamIssues = cache(
  async (
    organizationId: string,
    teamId: string,
    filters?: TeamIssueFilters,
    windowSize = TEAM_ISSUE_WINDOW_DEFAULT,
  ) => {
    const conditions = [
      eq(issue.organizationId, organizationId),
      eq(issue.teamId, teamId),
    ];
    if (filters?.state?.length) {
      conditions.push(inArray(issue.stateId, filters.state));
    }
    if (filters?.assignee?.length) {
      conditions.push(inArray(issue.assigneeId, filters.assignee));
    }
    if (filters?.priority?.length) {
      conditions.push(inArray(issue.priority, filters.priority));
    }
    if (filters?.project) {
      conditions.push(eq(issue.projectId, filters.project));
    }
    if (filters?.cycle) {
      conditions.push(eq(issue.cycleId, filters.cycle));
    }
    if (filters?.label?.length) {
      conditions.push(
        sql`exists (
          select 1 from ${issueLabel}
          where ${issueLabel.issueId} = ${issue.id}
            and ${issueLabel.organizationId} = ${organizationId}
            and ${inArray(issueLabel.labelId, filters.label)}
        )`,
      );
    }
    const whereClause = and(...conditions);
    // Window inside SQL, per state: the board needs the first rows of every
    // column, not the first rows of the team keyspace. row_number uses the
    // same manual ordering the rendered surfaces use, so a rendered row is
    // always the correct positional neighbor for fractional-order writes.
    // count(*) over the same partition rides in the one ranked subquery —
    // no separate count round trip just to render honest totals.
    const rankedIssues = db
      .select({
        id: issue.id,
        stateRowNumber: sql<number>`row_number() over (
            partition by ${issue.stateId}
            order by ${issue.orderKey} asc, ${issue.number} asc
          )`.as("state_row_number"),
        stateTotal: sql<number>`count(*) over (
            partition by ${issue.stateId}
          )`.as("state_total"),
      })
      .from(issue)
      .where(whereClause)
      .as("ranked_issues");

    const rows = await db
      .select({
        ...issueRowSelection(),
        stateTotal: rankedIssues.stateTotal,
      })
      .from(issue)
      .innerJoin(rankedIssues, eq(rankedIssues.id, issue.id))
      .innerJoin(teamSettings, eq(teamSettings.teamId, issue.teamId))
      .innerJoin(
        workflowState,
        and(
          eq(workflowState.id, issue.stateId),
          eq(workflowState.teamId, issue.teamId),
        ),
      )
      .leftJoin(user, eq(user.id, issue.assigneeId))
      .where(sql`${rankedIssues.stateRowNumber} <= ${windowSize}`)
      .orderBy(asc(issue.orderKey), asc(issue.number));

    const totalsByState = new Map<string, number>();
    const issueRows: IssueRow[] = [];
    for (const row of rows) {
      totalsByState.set(row.stateId, Number(row.stateTotal));
      const { stateTotal: _stateTotal, ...issueRow } = row;
      issueRows.push(issueRow);
    }
    const stateCounts = Object.fromEntries(totalsByState);
    const totalCount = [...totalsByState.values()].reduce(
      (sum, total) => sum + total,
      0,
    );
    const items = await attachLabels(issueRows);
    return {
      items,
      stateCounts,
      totalCount,
      hiddenCount: Math.max(0, totalCount - items.length),
      windowSize,
    };
  },
);

// The personal surface reads — workspace-wide, anchored on the user rather
// than a team. Assigned excludes terminal categories entirely: completed or
// canceled work is no longer on anyone's plate, and the empty state can then
// honestly say so. Created windows to the recent 50 — the stated scale
// answer (spec 004): assigned load is naturally bounded, created history is
// not, and the probe evidence puts 50 rows far inside the comfort band.
const TERMINAL_CATEGORIES = ["completed", "canceled"] as const;

export const getAssignedIssues = cache(
  async (organizationId: string, userId: string, limit = 200) => {
    const rows = await db
      .select(issueRowSelection())
      .from(issue)
      .innerJoin(teamSettings, eq(teamSettings.teamId, issue.teamId))
      .innerJoin(
        workflowState,
        and(
          eq(workflowState.id, issue.stateId),
          eq(workflowState.teamId, issue.teamId),
        ),
      )
      .leftJoin(user, eq(user.id, issue.assigneeId))
      .where(
        and(
          eq(issue.organizationId, organizationId),
          eq(issue.assigneeId, userId),
          notInArray(workflowState.category, [...TERMINAL_CATEGORIES]),
        ),
      )
      .orderBy(
        // The focus ordering: priority first (urgent high, none last),
        // then earliest due date, then the board order as the stable tail.
        sql`case when ${issue.priority} = 0 then 5 else ${issue.priority} end`,
        asc(issue.dueDate),
        asc(issue.orderKey),
        asc(issue.number),
      )
      .limit(limit + 1);
    const window = sliceWindow(rows satisfies IssueRow[], limit);
    return {
      items: await attachLabels(window.items),
      hasMore: window.hasMore,
    };
  },
);

// Workspace-home focus window: overdue first, then work due today, then
// started work, then everything else — priority inside each band. The query
// itself carries the cap; fetching every assigned row to slice it in memory
// would make the dashboard cost grow with personal history.
export const getHomeAssignedIssues = cache(
  async (organizationId: string, userId: string, limit = 6) => {
    const today = todayIso();
    const rows = await db
      .select(issueRowSelection())
      .from(issue)
      .innerJoin(teamSettings, eq(teamSettings.teamId, issue.teamId))
      .innerJoin(
        workflowState,
        and(
          eq(workflowState.id, issue.stateId),
          eq(workflowState.teamId, issue.teamId),
        ),
      )
      .leftJoin(user, eq(user.id, issue.assigneeId))
      .where(
        and(
          eq(issue.organizationId, organizationId),
          eq(issue.assigneeId, userId),
          notInArray(workflowState.category, [...TERMINAL_CATEGORIES]),
        ),
      )
      .orderBy(
        sql`case
          when ${issue.dueDate} is not null and ${issue.dueDate} < ${today} then 0
          when ${issue.dueDate} = ${today} then 1
          when ${workflowState.category} = 'started' then 2
          else 3
        end`,
        sql`case when ${issue.priority} = 0 then 5 else ${issue.priority} end`,
        asc(issue.dueDate),
        asc(issue.orderKey),
        asc(issue.number),
      )
      .limit(limit + 1);
    return {
      items: await attachLabels(rows.slice(0, limit) satisfies IssueRow[]),
      hasMore: rows.length > limit,
    };
  },
);

export const getCreatedIssues = cache(
  async (organizationId: string, userId: string) => {
    const rows = await db
      .select(issueRowSelection())
      .from(issue)
      .innerJoin(teamSettings, eq(teamSettings.teamId, issue.teamId))
      .innerJoin(
        workflowState,
        and(
          eq(workflowState.id, issue.stateId),
          eq(workflowState.teamId, issue.teamId),
        ),
      )
      .leftJoin(user, eq(user.id, issue.assigneeId))
      .where(
        and(
          eq(issue.organizationId, organizationId),
          eq(issue.creatorId, userId),
        ),
      )
      .orderBy(desc(issue.createdAt))
      .limit(50);
    return attachLabels(rows satisfies IssueRow[]);
  },
);

// Palette search — the only honest way to reach an issue once a workspace
// outgrows scanning. Matches the human identifier (ENG-142) or the title,
// ranked key-match first; windowed hard because a palette answer is a
// handful of rows by design.
function escapeLikePattern(value: string): string {
  return value.replace(/[\\%_]/g, (char) => `\\${char}`);
}

export const searchIssues = cache(
  async (organizationId: string, query: string, limit = 8) => {
    const trimmed = query.trim();
    if (!trimmed) {
      return [];
    }
    // Fast path for exact KEY-NUM lookup using the unique (team_id, number) index.
    const exactMatch = IDENTIFIER_PATTERN.exec(trimmed.toUpperCase());
    if (exactMatch) {
      const exactNumber = Number.parseInt(exactMatch[2] ?? "0", 10);
      if (
        Number.isSafeInteger(exactNumber) &&
        exactNumber >= 1 &&
        exactNumber <= PG_INT4_MAX
      ) {
        const rows = await db
          .select(issueRowSelection())
          .from(issue)
          .innerJoin(teamSettings, eq(teamSettings.teamId, issue.teamId))
          .innerJoin(
            workflowState,
            and(
              eq(workflowState.id, issue.stateId),
              eq(workflowState.teamId, issue.teamId),
            ),
          )
          .leftJoin(user, eq(user.id, issue.assigneeId))
          .where(
            and(
              eq(issue.organizationId, organizationId),
              eq(teamSettings.key, exactMatch[1] ?? ""),
              eq(issue.number, exactNumber),
            ),
          )
          .limit(limit);
        if (rows.length > 0) {
          return attachLabels(rows satisfies IssueRow[]);
        }
      }
    }
    const pattern = `%${escapeLikePattern(trimmed)}%`;
    const rows = await db
      .select(issueRowSelection())
      .from(issue)
      .innerJoin(teamSettings, eq(teamSettings.teamId, issue.teamId))
      .innerJoin(
        workflowState,
        and(
          eq(workflowState.id, issue.stateId),
          eq(workflowState.teamId, issue.teamId),
        ),
      )
      .leftJoin(user, eq(user.id, issue.assigneeId))
      .where(
        and(
          eq(issue.organizationId, organizationId),
          sql`(
            ${issue.title} ilike ${pattern} escape '\\'
            or ${teamSettings.key} || '-' || ${issue.number}::text ilike ${pattern} escape '\\'
          )`,
        ),
      )
      .orderBy(desc(issue.updatedAt))
      .limit(limit);
    return attachLabels(rows satisfies IssueRow[]);
  },
);

export const getProjectIssues = cache(
  async (organizationId: string, projectId: string, limit = 200) => {
    const rows = await db
      .select(issueRowSelection())
      .from(issue)
      .innerJoin(teamSettings, eq(teamSettings.teamId, issue.teamId))
      .innerJoin(
        workflowState,
        and(
          eq(workflowState.id, issue.stateId),
          eq(workflowState.teamId, issue.teamId),
        ),
      )
      .leftJoin(user, eq(user.id, issue.assigneeId))
      .where(
        and(
          eq(issue.organizationId, organizationId),
          eq(issue.projectId, projectId),
        ),
      )
      .orderBy(desc(issue.updatedAt))
      .limit(limit + 1);
    const window = sliceWindow(rows satisfies IssueRow[], limit);
    return {
      items: await attachLabels(window.items),
      hasMore: window.hasMore,
    };
  },
);

export const getSubIssues = cache(
  async (organizationId: string, parentId: string, limit = 100) => {
    const rows = await db
      .select(issueRowSelection())
      .from(issue)
      .innerJoin(teamSettings, eq(teamSettings.teamId, issue.teamId))
      .innerJoin(
        workflowState,
        and(
          eq(workflowState.id, issue.stateId),
          eq(workflowState.teamId, issue.teamId),
        ),
      )
      .leftJoin(user, eq(user.id, issue.assigneeId))
      .where(
        and(
          eq(issue.organizationId, organizationId),
          eq(issue.parentId, parentId),
        ),
      )
      .orderBy(issue.number)
      .limit(limit + 1);
    const window = sliceWindow(rows satisfies IssueRow[], limit);
    return {
      items: await attachLabels(window.items),
      hasMore: window.hasMore,
    };
  },
);

const IDENTIFIER_PATTERN = /^([A-Z][A-Z0-9]{0,6})-(\d+)$/;

// Canonical deep-link resolution: ENG-123 → team_settings (org, "ENG") →
// issue (team, 123). The identifier is a route-level concept; the database
// only ever stores the number.
export const getIssueByIdentifier = cache(
  async (organizationId: string, identifier: string) => {
    const match = IDENTIFIER_PATTERN.exec(identifier.toUpperCase());
    if (!match) {
      return null;
    }
    const [, key, numberText] = match;
    const number = Number.parseInt(numberText ?? "0", 10);
    if (!Number.isSafeInteger(number) || number < 1 || number > PG_INT4_MAX) {
      return null;
    }
    const settings = await db
      .select({ teamId: teamSettings.teamId, key: teamSettings.key })
      .from(teamSettings)
      .where(
        and(
          eq(teamSettings.organizationId, organizationId),
          eq(teamSettings.key, key ?? ""),
        ),
      )
      .limit(1);
    const settingsRow = settings[0];
    if (!settingsRow) {
      return null;
    }
    const rows = await db
      .select({
        ...issueRowSelection(),
        description: issue.description,
        creatorId: issue.creatorId,
        startedAt: issue.startedAt,
        completedAt: issue.completedAt,
        canceledAt: issue.canceledAt,
        createdAt: issue.createdAt,
        teamId: issue.teamId,
      })
      .from(issue)
      .innerJoin(teamSettings, eq(teamSettings.teamId, issue.teamId))
      .innerJoin(
        workflowState,
        and(
          eq(workflowState.id, issue.stateId),
          eq(workflowState.teamId, issue.teamId),
        ),
      )
      .leftJoin(user, eq(user.id, issue.assigneeId))
      .where(
        and(eq(issue.teamId, settingsRow.teamId), eq(issue.number, number)),
      )
      .limit(1);
    const row = rows[0];
    if (!row) {
      return null;
    }
    const labeled = await attachLabels([row]);
    const withLabels = labeled[0];
    if (!withLabels) {
      return null;
    }
    return { ...withLabels, key: settingsRow.key };
  },
);

// The parent pointer rendered on a sub-issue's detail page — narrow:
// identifier parts and title only, never the whole row.
export const getParentSummary = cache(
  async (organizationId: string, parentId: string) => {
    const rows = await db
      .select({
        id: issue.id,
        number: issue.number,
        title: issue.title,
        teamKey: teamSettings.key,
      })
      .from(issue)
      .innerJoin(teamSettings, eq(teamSettings.teamId, issue.teamId))
      .where(
        and(eq(issue.organizationId, organizationId), eq(issue.id, parentId)),
      )
      .limit(1);
    return rows[0] ?? null;
  },
);
