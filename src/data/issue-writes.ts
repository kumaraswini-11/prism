import "server-only";

import { and, desc, eq, inArray, sql } from "drizzle-orm";
import type { BatchItem } from "drizzle-orm/batch";
import { generateKeyBetween } from "fractional-indexing";

import { auditEventInsert } from "@/data/audit";
import { DomainValidationError } from "@/data/errors";
import { db } from "@/db";
import {
  cycle,
  issue,
  issueLabel,
  label,
  member,
  project,
  teamSettings,
  user,
  workflowState,
} from "@/db/schema";

// The write half of the issue data layer — mutations, invariants, and the
// audit events that must commit in the same batch as the change itself.
// Reads live in ./issue.ts; the halves share no plumbing, and the split
// keeps each module inside single-responsibility size. Actions import the
// write functions from here; pages never need this module.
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
    .select({
      teamId: teamSettings.teamId,
      archivedAt: teamSettings.archivedAt,
    })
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
  if (rows[0].archivedAt) {
    throw new DomainValidationError(
      "That team is archived. Unarchive it before creating new work there.",
    );
  }
}

// A cycle can only hold issues of its own team — the composite FK rejects
// cross-team rows at the database; this check exists for the honest error.
async function assertCycleInTeam(
  teamId: string,
  cycleId: string | null | undefined,
) {
  if (!cycleId) {
    return;
  }
  const rows = await db
    .select({ id: cycle.id, status: cycle.status })
    .from(cycle)
    .where(and(eq(cycle.teamId, teamId), eq(cycle.id, cycleId)))
    .limit(1);
  if (!rows[0]) {
    throw new DomainValidationError("That cycle does not belong to this team.");
  }
  if (rows[0].status === "completed") {
    throw new DomainValidationError(
      "That cycle is completed — done issues stay in it as the record, but no new work can be added.",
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
  cycleId?: string | null;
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
    assertCycleInTeam(input.teamId, input.cycleId),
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

  // New work queues behind existing work: the key appends at the end of
  // the team keyspace, which lands the issue last in its state group under
  // every grouped rendering. Ordering reads tiebreak by number, so even a
  // concurrent-create key collision degrades to a deterministic order that
  // the next drag heals — keys never need uniqueness enforcement.
  const lastKeys = await db
    .select({ orderKey: issue.orderKey })
    .from(issue)
    .where(eq(issue.teamId, input.teamId))
    .orderBy(desc(issue.orderKey))
    .limit(1);
  const orderKey = generateKeyBetween(lastKeys[0]?.orderKey ?? null, null);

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
      cycleId: input.cycleId ?? null,
      parentId: input.parentId ?? null,
      dueDate: input.dueDate ?? null,
      orderKey,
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
  cycleId?: string | null;
  dueDate?: string | null;
  labelIds?: string[];
};

// Change-set update: only provided fields apply, and the audit event
// records exactly what moved — with display snapshots for reference fields
// so history survives renames and deletions (D11). Mutation and event are
// one batch: the change and its record can never disagree.

// The board write (spec 004). One drag = one atomic batch: state, position,
// timestamps, and audit commit or roll back together. The client sends the
// keys of the new neighbors — never indexes — and the server owns key
// generation. Position is meaningless without the column, so cross-column
// drags carry both in the same write.
//
// Ordering model: one keyspace per team, shared by board and list. A pure
// state change keeps the existing key — the issue slots into the target
// column at its key position, because the team's priority order is
// state-independent and columns merely filter it.
export async function reorderIssue({
  organizationId,
  issueId,
  actorId,
  stateId,
  beforeKey,
  afterKey,
}: {
  organizationId: string;
  issueId: string;
  actorId: string;
  stateId: string;
  beforeKey: string | null;
  afterKey: string | null;
}) {
  const rows = await db
    .select()
    .from(issue)
    .innerJoin(teamSettings, eq(teamSettings.teamId, issue.teamId))
    .where(and(eq(issue.id, issueId), eq(issue.organizationId, organizationId)))
    .limit(1);
  const joined = rows[0];
  if (!joined) {
    throw new DomainValidationError("Issue not found in this workspace.");
  }
  const existing = joined.issue;
  const identifier = `${joined.team_settings.key}-${existing.number}`;

  const states = await db
    .select({
      id: workflowState.id,
      name: workflowState.name,
      category: workflowState.category,
    })
    .from(workflowState)
    .where(
      and(
        eq(workflowState.id, stateId),
        eq(workflowState.teamId, existing.teamId),
      ),
    )
    .limit(1);
  const target = states[0];
  if (!target) {
    throw new DomainValidationError("That state does not belong to this team.");
  }

  if (beforeKey && afterKey && beforeKey >= afterKey) {
    throw new DomainValidationError(
      "That drop position is no longer computable because the neighboring ordering keys collide. Move the issue above or below the colliding rows instead.",
    );
  }
  const orderKey = generateKeyBetween(beforeKey, afterKey);
  const stateChanged = existing.stateId !== stateId;
  const set: Record<string, unknown> = { orderKey, stateId };
  if (stateChanged) {
    Object.assign(
      set,
      categoryTimestamps(target.category, {
        startedAt: existing.startedAt,
        completedAt: existing.completedAt,
        canceledAt: existing.canceledAt,
      }),
    );
  }

  const changes: { field: string; from?: unknown; to?: unknown }[] = [
    { field: "position" },
  ];
  if (stateChanged) {
    const fromState = await db
      .select({ name: workflowState.name })
      .from(workflowState)
      .where(eq(workflowState.id, existing.stateId))
      .limit(1);
    changes.push({
      field: "state",
      from: fromState[0]?.name ?? "Unknown",
      to: target.name,
    });
  }

  await db.batch([
    db
      .update(issue)
      .set(set)
      .where(
        and(eq(issue.id, issueId), eq(issue.organizationId, organizationId)),
      ),
    auditEventInsert({
      organizationId,
      actorId,
      action: stateChanged ? "issue.updated" : "issue.reordered",
      entityType: "issue",
      entityId: issueId,
      metadata: {
        identifier,
        title: existing.title,
        changes,
      },
    }),
  ]);
  return { orderKey };
}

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
    const lastKeyRows = await db
      .select({ orderKey: issue.orderKey })
      .from(issue)
      .where(eq(issue.teamId, existing.teamId))
      .orderBy(desc(issue.orderKey))
      .limit(1);
    set.orderKey = generateKeyBetween(lastKeyRows[0]?.orderKey ?? null, null);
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

  if (input.cycleId !== undefined && input.cycleId !== existing.cycleId) {
    await assertCycleInTeam(existing.teamId, input.cycleId);
    const ids = [existing.cycleId, input.cycleId].filter(
      (idValue): idValue is string => typeof idValue === "string",
    );
    const rows = ids.length
      ? await db
          .select({ id: cycle.id, number: cycle.number, name: cycle.name })
          .from(cycle)
          .where(inArray(cycle.id, ids))
      : [];
    const labelOf = (idValue: string | null) => {
      if (!idValue) {
        return null;
      }
      const found = rows.find((r) => r.id === idValue);
      return found
        ? found.name
          ? `${found.name} ${found.number}`
          : `Cycle ${found.number}`
        : "A deleted cycle";
    };
    set.cycleId = input.cycleId;
    changes.push({
      field: "cycle",
      from: existing.cycleId
        ? { id: existing.cycleId, name: labelOf(existing.cycleId) }
        : null,
      to: input.cycleId
        ? { id: input.cycleId, name: labelOf(input.cycleId) }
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
