import "server-only";

import { and, asc, eq, sql } from "drizzle-orm";

import { assertTeamInWorkspace, isUniqueViolation } from "@/data/_guards";
import { auditEventInsert } from "@/data/audit";
import { cycleDisplayName } from "@/data/cycle";
import { DomainValidationError } from "@/data/errors";
import { db } from "@/db";
import { cycle, issue, teamSettings, workflowState } from "@/db/schema";
import { isoDateSchema } from "@/lib/validation";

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
    !isoDateSchema.safeParse(startsOn).success ||
    !isoDateSchema.safeParse(endsOn).success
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
    if (isUniqueViolation(error)) {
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
// One atomic CTE statement: locks/transitions only when status = 'active'
// (preventing concurrent double-completion), creates or reuses the next
// cycle, moves EVERY unfinished issue by subquery (so concurrent assignments
// cannot be stranded in a completed cycle), and writes a bounded audit row
// (no unbounded movedIssueIds array in JSONB).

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

  const upcoming = await db
    .select({ id: cycle.id })
    .from(cycle)
    .where(and(eq(cycle.teamId, existing.teamId), eq(cycle.status, "upcoming")))
    .orderBy(asc(cycle.startsOn))
    .limit(1);

  let nextCycleId: string;
  let createNext: { startsOn: string; endsOn: string } | null = null;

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
    const startsOn = addDays(existing.endsOn, 1);
    const endsOn = addDays(startsOn, cadence * 7 - 1);
    createNext = { startsOn, endsOn };
  }

  const auditId = crypto.randomUUID();

  // Conditional transition + rollover + audit execute atomically in one
  // statement; if a concurrent request already completed this cycle, 0 rows
  // transition, no next cycle is created, and no issues/audits are touched.
  const result = createNext
    ? await db.execute<{ moved_count: number; next_cycle_id: string }>(sql`
        WITH completed AS (
          UPDATE ${cycle}
          SET status = 'completed', updated_at = now()
          WHERE ${cycle.id} = ${cycleId}
            AND ${cycle.organizationId} = ${organizationId}
            AND ${cycle.status} = 'active'
          RETURNING ${cycle.id}, ${cycle.teamId}
        ),
        bumped AS (
          UPDATE ${teamSettings}
          SET last_cycle_number = last_cycle_number + 1, updated_at = now()
          FROM completed
          WHERE ${teamSettings.teamId} = completed.team_id
          RETURNING ${teamSettings.lastCycleNumber} AS next_number, completed.team_id
        ),
        inserted_next AS (
          INSERT INTO ${cycle} (id, organization_id, team_id, number, starts_on, ends_on, status)
          SELECT ${nextCycleId}, ${organizationId}, bumped.team_id, bumped.next_number, ${createNext.startsOn}::date, ${createNext.endsOn}::date, 'upcoming'
          FROM bumped
          RETURNING id
        ),
        moved AS (
          UPDATE ${issue}
          SET cycle_id = (SELECT id FROM inserted_next), updated_at = now()
          WHERE ${issue.cycleId} = ${cycleId}
            AND ${issue.organizationId} = ${organizationId}
            AND EXISTS (SELECT 1 FROM inserted_next)
            AND NOT EXISTS (
              SELECT 1 FROM ${workflowState} ws
              WHERE ws.id = ${issue.stateId}
                AND ws.team_id = ${issue.teamId}
                AND ws.category IN ('completed', 'canceled')
            )
          RETURNING ${issue.id}
        ),
        audited AS (
          INSERT INTO audit_event (id, organization_id, actor_id, actor_type, action, entity_type, entity_id, metadata)
          SELECT ${auditId}, ${organizationId}, ${actorId}, 'user', 'cycle.completed', 'cycle', completed.id,
                 jsonb_build_object(
                   'movedIssueCount', (SELECT count(*)::int FROM moved),
                   'nextCycleId', (SELECT id FROM inserted_next)
                 )
          FROM completed
        )
        SELECT (SELECT count(*)::int FROM moved) AS moved_count,
               (SELECT id FROM inserted_next) AS next_cycle_id
        FROM completed
      `)
    : await db.execute<{ moved_count: number; next_cycle_id: string }>(sql`
        WITH completed AS (
          UPDATE ${cycle}
          SET status = 'completed', updated_at = now()
          WHERE ${cycle.id} = ${cycleId}
            AND ${cycle.organizationId} = ${organizationId}
            AND ${cycle.status} = 'active'
          RETURNING ${cycle.id}
        ),
        moved AS (
          UPDATE ${issue}
          SET cycle_id = ${nextCycleId}, updated_at = now()
          WHERE ${issue.cycleId} = ${cycleId}
            AND ${issue.organizationId} = ${organizationId}
            AND EXISTS (SELECT 1 FROM completed)
            AND NOT EXISTS (
              SELECT 1 FROM ${workflowState} ws
              WHERE ws.id = ${issue.stateId}
                AND ws.team_id = ${issue.teamId}
                AND ws.category IN ('completed', 'canceled')
            )
          RETURNING ${issue.id}
        ),
        audited AS (
          INSERT INTO audit_event (id, organization_id, actor_id, actor_type, action, entity_type, entity_id, metadata)
          SELECT ${auditId}, ${organizationId}, ${actorId}, 'user', 'cycle.completed', 'cycle', completed.id,
                 jsonb_build_object(
                   'movedIssueCount', (SELECT count(*)::int FROM moved),
                   'nextCycleId', ${nextCycleId}
                 )
          FROM completed
        )
        SELECT (SELECT count(*)::int FROM moved) AS moved_count,
               ${nextCycleId}::text AS next_cycle_id
        FROM completed
      `);

  const row = result.rows[0];
  if (!row) {
    throw new DomainValidationError(
      "This cycle is no longer active — it may have already been completed.",
    );
  }
  return {
    movedCount: Number(row.moved_count),
    nextCycleId: row.next_cycle_id,
  };
}
