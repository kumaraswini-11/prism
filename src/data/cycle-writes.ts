import "server-only";

import { and, asc, eq, inArray, notInArray, sql } from "drizzle-orm";
import type { BatchItem } from "drizzle-orm/batch";

import { auditEventInsert } from "@/data/audit";
import { cycleDisplayName } from "@/data/cycle";
import { DomainValidationError } from "@/data/errors";
import { db } from "@/db";
import { cycle, issue, teamSettings, workflowState } from "@/db/schema";

// The write half of cycles — mutations, invariants, rollover. Reads and
// display helpers live in ./cycle.ts; the split mirrors issue/issue-writes.
//
// Every date here is a 'yyyy-mm-dd' string with no timezone component, by
// schema design. Arithmetic is UTC-midnight-only — never local time.

function addDays(isoDate: string, days: number): string {
  const d = new Date(`${isoDate}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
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

async function getTeamCycleRow(organizationId: string, cycleId: string) {
  const rows = await db
    .select()
    .from(cycle)
    .where(and(eq(cycle.organizationId, organizationId), eq(cycle.id, cycleId)))
    .limit(1);
  return rows[0] ?? null;
}

function assertValidDateRange(startsOn: string, endsOn: string) {
  if (
    !/^\d{4}-\d{2}-\d{2}$/.test(startsOn) ||
    !/^\d{4}-\d{2}-\d{2}$/.test(endsOn)
  ) {
    throw new DomainValidationError("Cycle dates must be valid dates.");
  }
  if (startsOn >= endsOn) {
    throw new DomainValidationError("The cycle must end after it starts.");
  }
}

type CreateCycleInput = {
  organizationId: string;
  teamId: string;
  actorId: string;
  name?: string | null;
  startsOn: string;
  endsOn: string;
};

export async function createCycle(input: CreateCycleInput) {
  await assertTeamInWorkspace(input.organizationId, input.teamId);
  assertValidDateRange(input.startsOn, input.endsOn);

  const id = crypto.randomUUID();
  // Same batch-counter pattern as issue numbering: the increment and the
  // insert commit atomically — no gaps under concurrency, no max+1 races.
  await db.batch([
    db
      .update(teamSettings)
      .set({ lastCycleNumber: sql`${teamSettings.lastCycleNumber} + 1` })
      .where(eq(teamSettings.teamId, input.teamId))
      .returning({ number: teamSettings.lastCycleNumber }),
    db.insert(cycle).values({
      id,
      organizationId: input.organizationId,
      teamId: input.teamId,
      number: sql`(SELECT last_cycle_number FROM team_settings WHERE team_id = ${input.teamId})`,
      name: input.name?.trim() || null,
      startsOn: input.startsOn,
      endsOn: input.endsOn,
    }),
    auditEventInsert({
      organizationId: input.organizationId,
      actorId: input.actorId,
      action: "cycle.created",
      entityType: "cycle",
      entityId: id,
      metadata: { startsOn: input.startsOn, endsOn: input.endsOn },
    }),
  ]);
  return { id };
}

type UpdateCycleInput = {
  organizationId: string;
  cycleId: string;
  actorId: string;
  name?: string | null;
  startsOn?: string;
  endsOn?: string;
};

// Upcoming cycles only — an active cycle's dates are its commitment, and a
// completed one is history. That constraint is what keeps editing honest
// rather than a silent rewrite of what the team planned.
export async function updateCycle(input: UpdateCycleInput) {
  const existing = await getTeamCycleRow(input.organizationId, input.cycleId);
  if (!existing) {
    throw new DomainValidationError("That cycle does not exist.");
  }
  if (existing.status !== "upcoming") {
    throw new DomainValidationError(
      "Only upcoming cycles can be edited — an active cycle is the team's commitment.",
    );
  }
  const startsOn = input.startsOn ?? existing.startsOn;
  const endsOn = input.endsOn ?? existing.endsOn;
  assertValidDateRange(startsOn, endsOn);

  await db.batch([
    db
      .update(cycle)
      .set({
        name:
          input.name === undefined ? existing.name : input.name?.trim() || null,
        startsOn,
        endsOn,
      })
      .where(eq(cycle.id, input.cycleId)),
    auditEventInsert({
      organizationId: input.organizationId,
      actorId: input.actorId,
      action: "cycle.updated",
      entityType: "cycle",
      entityId: input.cycleId,
      metadata: { startsOn, endsOn },
    }),
  ]);
}

// upcoming → active, explicit only (spec 005: nothing clock-driven, ever).
// The partial unique index cycle_one_active_per_team is the database
// backstop — the pre-check exists only to give the honest error message.
export async function activateCycle(
  organizationId: string,
  cycleId: string,
  actorId: string,
) {
  const existing = await getTeamCycleRow(organizationId, cycleId);
  if (!existing) {
    throw new DomainValidationError("That cycle does not exist.");
  }
  if (existing.status !== "upcoming") {
    throw new DomainValidationError("Only an upcoming cycle can be activated.");
  }
  const activeRows = await db
    .select({ id: cycle.id, number: cycle.number, name: cycle.name })
    .from(cycle)
    .where(and(eq(cycle.teamId, existing.teamId), eq(cycle.status, "active")))
    .limit(1);
  if (activeRows[0]) {
    throw new DomainValidationError(
      `${cycleDisplayName(activeRows[0])} is already active — complete it before activating the next one.`,
    );
  }

  // The partial unique index is the real invariant — the pre-check above
  // only covers the common case. Two concurrent activations race past it
  // together, and the loser hits the index: mapped here to the same honest
  // message rather than an opaque database failure.
  try {
    await db.batch([
      db.update(cycle).set({ status: "active" }).where(eq(cycle.id, cycleId)),
      auditEventInsert({
        organizationId,
        actorId,
        action: "cycle.activated",
        entityType: "cycle",
        entityId: cycleId,
        metadata: {},
      }),
    ]);
  } catch (error) {
    if (
      typeof error === "object" &&
      error !== null &&
      "code" in error &&
      (error as { code?: string }).code === "23505"
    ) {
      throw new DomainValidationError(
        "Another cycle is already active — complete it before activating the next one.",
      );
    }
    throw error;
  }
}

// ---------------------------------------------------------------------------
// Completion — the correctness-critical write of the cycle system (spec 005)
// ---------------------------------------------------------------------------
//
// One batched write, always: mark completed, create-or-reuse the next cycle,
// move every unfinished issue, audit — all commit or nothing does. A partial
// rollover is corrupted planning truth, so there is no other shape.

export async function completeCycle(
  organizationId: string,
  cycleId: string,
  actorId: string,
) {
  const existing = await getTeamCycleRow(organizationId, cycleId);
  if (!existing) {
    throw new DomainValidationError("That cycle does not exist.");
  }
  if (existing.status !== "active") {
    throw new DomainValidationError("Only the active cycle can be completed.");
  }

  // Unfinished = state category outside completed/canceled — keyed off the
  // category, never the name (D2 discipline).
  const terminalStates = await db
    .select({ id: workflowState.id })
    .from(workflowState)
    .where(
      and(
        eq(workflowState.teamId, existing.teamId),
        inArray(workflowState.category, ["completed", "canceled"]),
      ),
    );
  const terminalIds = terminalStates.map((row) => row.id);

  const unfinished = await db
    .select({ id: issue.id })
    .from(issue)
    .where(
      and(
        eq(issue.cycleId, cycleId),
        terminalIds.length > 0
          ? notInArray(issue.stateId, terminalIds)
          : undefined,
      ),
    );

  // The rollover target: the earliest upcoming cycle, or one created from
  // the team's cadence config — in the same batch. No cadence means
  // completion is honestly blocked (spec 005 no-N+1 rule, pinned).
  const upcoming = await db
    .select()
    .from(cycle)
    .where(and(eq(cycle.teamId, existing.teamId), eq(cycle.status, "upcoming")))
    .orderBy(asc(cycle.startsOn))
    .limit(1);

  let nextCycleId: string;
  const statements: BatchItem<"pg">[] = [];

  if (upcoming[0]) {
    nextCycleId = upcoming[0].id;
  } else {
    const settings = await db
      .select({ cycleCadenceWeeks: teamSettings.cycleCadenceWeeks })
      .from(teamSettings)
      .where(eq(teamSettings.teamId, existing.teamId))
      .limit(1);
    const cadence = settings[0]?.cycleCadenceWeeks;
    if (!cadence) {
      throw new DomainValidationError(
        "This team has no cycle cadence configured — set one in team settings before completing a cycle, or create the next cycle manually.",
      );
    }
    nextCycleId = crypto.randomUUID();
    // Contiguous cadence: the next cycle starts the day after this one
    // ends, keeping the team's rhythm on schedule regardless of when the
    // completion action actually fires.
    const nextStartsOn = addDays(existing.endsOn, 1);
    const nextEndsOn = addDays(nextStartsOn, cadence * 7 - 1);
    statements.push(
      db
        .update(teamSettings)
        .set({ lastCycleNumber: sql`${teamSettings.lastCycleNumber} + 1` })
        .where(eq(teamSettings.teamId, existing.teamId))
        .returning({ number: teamSettings.lastCycleNumber }),
      db.insert(cycle).values({
        id: nextCycleId,
        organizationId,
        teamId: existing.teamId,
        number: sql`(SELECT last_cycle_number FROM team_settings WHERE team_id = ${existing.teamId})`,
        startsOn: nextStartsOn,
        endsOn: nextEndsOn,
      }),
    );
  }

  statements.push(
    db.update(cycle).set({ status: "completed" }).where(eq(cycle.id, cycleId)),
  );

  if (unfinished.length > 0) {
    statements.push(
      db
        .update(issue)
        .set({ cycleId: nextCycleId })
        .where(
          and(
            eq(issue.cycleId, cycleId),
            inArray(
              issue.id,
              unfinished.map((row) => row.id),
            ),
          ),
        ),
    );
  }

  statements.push(
    auditEventInsert({
      organizationId,
      actorId,
      action: "cycle.completed",
      entityType: "cycle",
      entityId: cycleId,
      metadata: {
        movedIssueCount: unfinished.length,
        movedIssueIds: unfinished.map((row) => row.id),
        nextCycleId,
      },
    }),
  );

  await db.batch(statements as [BatchItem<"pg">, ...BatchItem<"pg">[]]);
  return { movedCount: unfinished.length, nextCycleId };
}
