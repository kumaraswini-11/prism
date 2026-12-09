import "server-only";

import { and, desc, eq, inArray, sql } from "drizzle-orm";
import type { BatchItem } from "drizzle-orm/batch";
import { cache } from "react";

import { auditEventInsert } from "@/data/audit";
import { DomainValidationError } from "@/data/errors";
import { db } from "@/db";
import {
  issue,
  issueLabel,
  label,
  member,
  project,
  teamSettings,
  user,
  workflowState,
} from "@/db/schema";

// ---------------------------------------------------------------------------
// Reads
// ---------------------------------------------------------------------------

// Narrow row shape for lists — dense rows need state, assignee, and labels
// but never descriptions. Identifiers are computed (`key || '-' || number`),
// never stored, so a team key rename cannot corrupt history.
type IssueRow = {
  id: string;
  number: number;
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
  parentId: string | null;
  updatedAt: Date;
};

function issueRowSelection() {
  return {
    id: issue.id,
    number: issue.number,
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

// A team's issues in board order: newest activity first inside the flat
// list; grouping by state is a presentation concern the page performs with
// the workflow states it already loaded.
export const getTeamIssues = cache(
  async (organizationId: string, teamId: string) => {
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
        and(eq(issue.organizationId, organizationId), eq(issue.teamId, teamId)),
      )
      .orderBy(desc(issue.updatedAt));
    return attachLabels(rows satisfies IssueRow[]);
  },
);

export const getProjectIssues = cache(
  async (organizationId: string, projectId: string) => {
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
      .orderBy(desc(issue.updatedAt));
    return attachLabels(rows satisfies IssueRow[]);
  },
);

export const getSubIssues = cache(
  async (organizationId: string, parentId: string) => {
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
      .orderBy(issue.number);
    return attachLabels(rows satisfies IssueRow[]);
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

// ---------------------------------------------------------------------------
// Writes
// ---------------------------------------------------------------------------

async function assertAssigneeIsMember(
  organizationId: string,
  assigneeId: string | null | undefined,
) {
  if (!assigneeId) {
    return;
  }
  const rows = await db
    .select({ id: member.id })
    .from(member)
    .where(
      and(
        eq(member.organizationId, organizationId),
        eq(member.userId, assigneeId),
      ),
    )
    .limit(1);
  if (!rows[0]) {
    throw new DomainValidationError(
      "The assignee is not a member of this workspace.",
    );
  }
}

// A label applied to an issue is a workspace label or belongs to the
// issue's team (D5 invariant). The composite FKs reject cross-workspace
// rows at the database; scope within the workspace is this check.
async function assertValidLabelIds(
  organizationId: string,
  teamId: string,
  labelIds: string[],
) {
  if (labelIds.length === 0) {
    return;
  }
  const rows = await db
    .select({ id: label.id, teamId: label.teamId })
    .from(label)
    .where(
      and(
        eq(label.organizationId, organizationId),
        inArray(label.id, labelIds),
      ),
    );
  const found = new Map(rows.map((row) => [row.id, row.teamId]));
  for (const id of labelIds) {
    const owner = found.get(id);
    if (owner === undefined) {
      throw new DomainValidationError("One of the labels does not exist.");
    }
    if (owner !== null && owner !== teamId) {
      throw new DomainValidationError(
        "A team label can only be applied to issues in its own team.",
      );
    }
  }
}

async function assertTeamInWorkspace(organizationId: string, teamId: string) {
  const rows = await db
    .select({ teamId: teamSettings.teamId })
    .from(teamSettings)
    .where(
      and(
        eq(teamSettings.organizationId, organizationId),
        eq(teamSettings.teamId, teamId),
      ),
    )
    .limit(1);
  if (!rows[0]) {
    throw new DomainValidationError(
      "That team does not belong to this workspace.",
    );
  }
}

async function assertProjectInWorkspace(
  organizationId: string,
  projectId: string | null | undefined,
) {
  if (!projectId) {
    return;
  }
  const rows = await db
    .select({ id: project.id })
    .from(project)
    .where(
      and(
        eq(project.organizationId, organizationId),
        eq(project.id, projectId),
      ),
    )
    .limit(1);
  if (!rows[0]) {
    throw new DomainValidationError(
      "That project does not belong to this workspace.",
    );
  }
}

async function assertParentInWorkspace(
  organizationId: string,
  parentId: string | null | undefined,
) {
  if (!parentId) {
    return;
  }
  const rows = await db
    .select({ id: issue.id })
    .from(issue)
    .where(
      and(eq(issue.organizationId, organizationId), eq(issue.id, parentId)),
    )
    .limit(1);
  if (!rows[0]) {
    throw new DomainValidationError(
      "The parent issue does not belong to this workspace.",
    );
  }
}

async function assertStateInTeam(teamId: string, stateId: string) {
  const rows = await db
    .select({ id: workflowState.id })
    .from(workflowState)
    .where(and(eq(workflowState.id, stateId), eq(workflowState.teamId, teamId)))
    .limit(1);
  if (!rows[0]) {
    throw new DomainValidationError("That state does not belong to the team.");
  }
}

export type CreateIssueInput = {
  organizationId: string;
  teamId: string;
  actorId: string;
  title: string;
  description?: string | null;
  stateId?: string;
  priority?: number;
  estimate?: number | null;
  assigneeId?: string | null;
  projectId?: string | null;
  parentId?: string | null;
  dueDate?: string | null;
  labelIds?: string[];
};

// The correctness-critical write (D4). One batch = one transaction:
//
// 1. The counter row UPDATE takes the row lock and serializes concurrent
//    creators — Postgres read-committed makes a second creator wait for the
//    first transaction to commit before its own update proceeds.
// 2. The issue INSERT reads the counter back by subquery, seeing statement
//    1's write because they share the transaction.
// 3. Labels and the audit event join the same batch — all or nothing. A
//    failed insert rolls the counter back with it, so numbers have no gaps.
//
// Verified by probe against Neon PG 18.7 (spec audit log); the concurrency
// probe re-verifies empirically in Movement 4.
export async function createIssue(input: CreateIssueInput) {
  const labelIds = input.labelIds ?? [];
  await Promise.all([
    assertTeamInWorkspace(input.organizationId, input.teamId),
    assertAssigneeIsMember(input.organizationId, input.assigneeId),
    assertValidLabelIds(input.organizationId, input.teamId, labelIds),
    assertProjectInWorkspace(input.organizationId, input.projectId),
    assertParentInWorkspace(input.organizationId, input.parentId),
  ]);

  let stateId = input.stateId;
  if (stateId) {
    await assertStateInTeam(input.teamId, stateId);
  } else {
    const fallback = await db
      .select({ id: workflowState.id })
      .from(workflowState)
      .where(
        and(
          eq(workflowState.teamId, input.teamId),
          eq(workflowState.isDefault, true),
        ),
      )
      .limit(1);
    stateId = fallback[0]?.id;
    if (!stateId) {
      throw new DomainValidationError("The team has no default state.");
    }
  }

  const id = crypto.randomUUID();
  const statements: BatchItem<"pg">[] = [
    db
      .update(teamSettings)
      .set({ lastIssueNumber: sql`${teamSettings.lastIssueNumber} + 1` })
      .where(eq(teamSettings.teamId, input.teamId))
      .returning({ number: teamSettings.lastIssueNumber }),
    db.insert(issue).values({
      id,
      organizationId: input.organizationId,
      teamId: input.teamId,
      number: sql`(SELECT last_issue_number FROM team_settings WHERE team_id = ${input.teamId})`,
      title: input.title,
      description: input.description ?? null,
      stateId,
      priority: input.priority ?? 0,
      estimate: input.estimate ?? null,
      assigneeId: input.assigneeId ?? null,
      creatorId: input.actorId,
      projectId: input.projectId ?? null,
      parentId: input.parentId ?? null,
      dueDate: input.dueDate ?? null,
    }),
    auditEventInsert({
      organizationId: input.organizationId,
      actorId: input.actorId,
      action: "issue.created",
      entityType: "issue",
      entityId: id,
      metadata: { title: input.title },
    }),
  ];
  if (labelIds.length > 0) {
    statements.push(
      db.insert(issueLabel).values(
        labelIds.map((labelId) => ({
          organizationId: input.organizationId,
          issueId: id,
          labelId,
        })),
      ),
    );
  }
  const results = await db.batch(
    statements as [BatchItem<"pg">, ...BatchItem<"pg">[]],
  );
  const counterRows = results[0] as unknown as { number: number }[];
  const number = counterRows[0]?.number;
  if (typeof number !== "number") {
    // Missing settings row fails loudly here rather than numbering at zero
    // — a team without settings is a broken team (bootstrap invariant).
    throw new Error("Issue numbering failed: team settings row missing.");
  }
  return { id, number };
}

// Status timestamps derive from the target state's CATEGORY (D2), never
// the raw state — a renamed "Done" column is still a completion.
function categoryTimestamps(
  category: string,
  existing: {
    startedAt: Date | null;
    completedAt: Date | null;
    canceledAt: Date | null;
  },
) {
  const now = new Date();
  switch (category) {
    case "started":
      return {
        startedAt: existing.startedAt ?? now,
        completedAt: null,
        canceledAt: null,
      };
    case "completed":
      return {
        startedAt: existing.startedAt ?? now,
        completedAt: now,
        canceledAt: null,
      };
    case "canceled":
      return {
        startedAt: existing.startedAt,
        completedAt: null,
        canceledAt: now,
      };
    default:
      // Reopened or never started — completion and cancellation are facts
      // that no longer hold; started_at keeps its history.
      return {
        startedAt: existing.startedAt,
        completedAt: null,
        canceledAt: null,
      };
  }
}

export type UpdateIssueInput = {
  organizationId: string;
  issueId: string;
  actorId: string;
  title?: string;
  description?: string | null;
  stateId?: string;
  priority?: number;
  estimate?: number | null;
  assigneeId?: string | null;
  projectId?: string | null;
  dueDate?: string | null;
  labelIds?: string[];
};

// Change-set update: only provided fields apply, and the audit event
// records exactly what moved — with display snapshots for reference fields
// so history survives renames and deletions (D11). Mutation and event are
// one batch: the change and its record can never disagree.
export async function updateIssue(input: UpdateIssueInput) {
  const rows = await db
    .select()
    .from(issue)
    .where(
      and(
        eq(issue.id, input.issueId),
        eq(issue.organizationId, input.organizationId),
      ),
    )
    .limit(1);
  const existing = rows[0];
  if (!existing) {
    throw new DomainValidationError("Issue not found in this workspace.");
  }

  if (input.assigneeId !== undefined) {
    await assertAssigneeIsMember(input.organizationId, input.assigneeId);
  }
  if (input.labelIds !== undefined) {
    await assertValidLabelIds(
      input.organizationId,
      existing.teamId,
      input.labelIds,
    );
  }

  const changes: { field: string; from?: unknown; to?: unknown }[] = [];
  const set: Record<string, unknown> = {};

  if (input.title !== undefined && input.title !== existing.title) {
    set.title = input.title;
    changes.push({ field: "title", from: existing.title, to: input.title });
  }
  if (
    input.description !== undefined &&
    input.description !== existing.description
  ) {
    set.description = input.description;
    // Long text never enters the append-only log — the field name is the
    // honest record that it changed.
    changes.push({ field: "description" });
  }
  if (input.priority !== undefined && input.priority !== existing.priority) {
    set.priority = input.priority;
    changes.push({
      field: "priority",
      from: existing.priority,
      to: input.priority,
    });
  }
  if (input.estimate !== undefined && input.estimate !== existing.estimate) {
    set.estimate = input.estimate;
    changes.push({
      field: "estimate",
      from: existing.estimate,
      to: input.estimate,
    });
  }
  if (input.dueDate !== undefined && input.dueDate !== existing.dueDate) {
    set.dueDate = input.dueDate;
    changes.push({
      field: "dueDate",
      from: existing.dueDate,
      to: input.dueDate,
    });
  }

  if (input.stateId !== undefined && input.stateId !== existing.stateId) {
    await assertStateInTeam(existing.teamId, input.stateId);
    const states = await db
      .select({
        id: workflowState.id,
        name: workflowState.name,
        category: workflowState.category,
      })
      .from(workflowState)
      .where(inArray(workflowState.id, [existing.stateId, input.stateId]));
    const from = states.find((s) => s.id === existing.stateId);
    const to = states.find((s) => s.id === input.stateId);
    set.stateId = input.stateId;
    Object.assign(
      set,
      categoryTimestamps(to?.category ?? "backlog", {
        startedAt: existing.startedAt,
        completedAt: existing.completedAt,
        canceledAt: existing.canceledAt,
      }),
    );
    changes.push({
      field: "state",
      from: { id: existing.stateId, name: from?.name ?? "Unknown state" },
      to: { id: input.stateId, name: to?.name ?? "Unknown state" },
    });
  }

  if (
    input.assigneeId !== undefined &&
    input.assigneeId !== existing.assigneeId
  ) {
    const ids = [existing.assigneeId, input.assigneeId].filter(
      (idValue): idValue is string => typeof idValue === "string",
    );
    const names = ids.length
      ? await db
          .select({ id: user.id, name: user.name })
          .from(user)
          .where(inArray(user.id, ids))
      : [];
    const nameOf = (idValue: string | null) =>
      idValue
        ? (names.find((n) => n.id === idValue)?.name ?? "A former member")
        : null;
    set.assigneeId = input.assigneeId;
    changes.push({
      field: "assignee",
      from: existing.assigneeId
        ? { id: existing.assigneeId, name: nameOf(existing.assigneeId) }
        : null,
      to: input.assigneeId
        ? { id: input.assigneeId, name: nameOf(input.assigneeId) }
        : null,
    });
  }

  if (input.projectId !== undefined && input.projectId !== existing.projectId) {
    await assertProjectInWorkspace(input.organizationId, input.projectId);
    const ids = [existing.projectId, input.projectId].filter(
      (idValue): idValue is string => typeof idValue === "string",
    );
    const names = ids.length
      ? await db
          .select({ id: project.id, name: project.name })
          .from(project)
          .where(inArray(project.id, ids))
      : [];
    const nameOf = (idValue: string | null) =>
      idValue
        ? (names.find((n) => n.id === idValue)?.name ?? "A deleted project")
        : null;
    set.projectId = input.projectId;
    changes.push({
      field: "project",
      from: existing.projectId
        ? { id: existing.projectId, name: nameOf(existing.projectId) }
        : null,
      to: input.projectId
        ? { id: input.projectId, name: nameOf(input.projectId) }
        : null,
    });
  }

  const statements: BatchItem<"pg">[] = [];

  if (Object.keys(set).length > 0) {
    statements.push(
      db
        .update(issue)
        .set(set)
        .where(
          and(
            eq(issue.id, input.issueId),
            eq(issue.organizationId, input.organizationId),
          ),
        ),
    );
  }

  if (input.labelIds !== undefined) {
    statements.push(
      db
        .delete(issueLabel)
        .where(
          and(
            eq(issueLabel.issueId, input.issueId),
            eq(issueLabel.organizationId, input.organizationId),
          ),
        ),
    );
    if (input.labelIds.length > 0) {
      statements.push(
        db.insert(issueLabel).values(
          input.labelIds.map((labelId) => ({
            organizationId: input.organizationId,
            issueId: input.issueId,
            labelId,
          })),
        ),
      );
    }
    changes.push({ field: "labels" });
  }

  if (statements.length === 0) {
    return { changed: false };
  }

  statements.push(
    auditEventInsert({
      organizationId: input.organizationId,
      actorId: input.actorId,
      action: "issue.updated",
      entityType: "issue",
      entityId: input.issueId,
      metadata: { changes },
    }),
  );

  await db.batch(statements as [BatchItem<"pg">, ...BatchItem<"pg">[]]);
  return { changed: true };
}

// Hard delete (D14): children are detached first inside the same batch —
// the composite parent FK is NO ACTION, so deleting without detaching is
// rejected by the database itself (probe-verified). Comments, labels, and
// relations cascade; the audit row survives with a title/identifier
// snapshot because the log is append-only. Numbers are never reused.
export async function deleteIssue({
  organizationId,
  issueId,
  actorId,
}: {
  organizationId: string;
  issueId: string;
  actorId: string;
}) {
  // The snapshot is resolved inside the write path — the audit log is
  // append-only, so identifier and title must be captured before the row
  // disappears, and no caller should be trusted to pass them honestly.
  const rows = await db
    .select({
      title: issue.title,
      number: issue.number,
      key: teamSettings.key,
    })
    .from(issue)
    .innerJoin(teamSettings, eq(teamSettings.teamId, issue.teamId))
    .where(and(eq(issue.id, issueId), eq(issue.organizationId, organizationId)))
    .limit(1);
  const row = rows[0];
  if (!row) {
    throw new DomainValidationError("Issue not found in this workspace.");
  }
  const identifier = `${row.key}-${row.number}`;
  await db.batch([
    db
      .update(issue)
      .set({ parentId: null })
      .where(
        and(
          eq(issue.parentId, issueId),
          eq(issue.organizationId, organizationId),
        ),
      ),
    db
      .delete(issue)
      .where(
        and(eq(issue.id, issueId), eq(issue.organizationId, organizationId)),
      ),
    auditEventInsert({
      organizationId,
      actorId,
      action: "issue.deleted",
      entityType: "issue",
      entityId: issueId,
      metadata: { identifier, title: row.title },
    }),
  ]);
}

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
