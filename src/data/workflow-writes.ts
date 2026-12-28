import "server-only";

import { and, asc, count, eq, ne, sql } from "drizzle-orm";
import type { BatchItem } from "drizzle-orm/batch";

import {
  assertTeamInWorkspace,
  isForeignKeyViolation,
  isUniqueViolation,
  validateNameAndColor,
} from "@/data/_guards";
import { auditEventInsert } from "@/data/audit";
import { DomainValidationError } from "@/data/errors";
import { sortWorkflowStates } from "@/data/workflow";
import { db } from "@/db";
import { issue, workflowState } from "@/db/schema";
import {
  CONFIGURABLE_WORKFLOW_CATEGORY_VALUES,
  type ConfigurableWorkflowCategory,
} from "@/lib/workflow-categories";

function isWorkflowCategory(
  value: string,
): value is ConfigurableWorkflowCategory {
  return (CONFIGURABLE_WORKFLOW_CATEGORY_VALUES as readonly string[]).includes(
    value,
  );
}

async function assertTeam(organizationId: string, teamId: string) {
  await assertTeamInWorkspace(organizationId, teamId, { allowArchived: true });
}

async function getState(
  organizationId: string,
  teamId: string,
  stateId: string,
) {
  const rows = await db
    .select()
    .from(workflowState)
    .where(
      and(
        eq(workflowState.organizationId, organizationId),
        eq(workflowState.teamId, teamId),
        eq(workflowState.id, stateId),
      ),
    )
    .limit(1);
  if (!rows[0])
    throw new DomainValidationError("That state does not belong to this team.");
  return rows[0];
}

function validate(name: string, color: string) {
  return validateNameAndColor(name, color, "A state needs a name.");
}

async function assertStateNameAvailable(
  teamId: string,
  name: string,
  excludeId?: string,
) {
  const conditions = [
    eq(workflowState.teamId, teamId),
    sql`lower(${workflowState.name}) = ${name.toLowerCase()}`,
  ];
  if (excludeId) conditions.push(ne(workflowState.id, excludeId));
  const rows = await db
    .select({ id: workflowState.id })
    .from(workflowState)
    .where(and(...conditions))
    .limit(1);
  if (rows[0])
    throw new DomainValidationError(
      "This team already has a state with that name.",
    );
}

// Triage is deliberately absent: spec 005 locks triage UI until intake exists.
// The enum category stays fixed in the schema, but users cannot create a
// half-real triage column from settings.
export async function createWorkflowState(input: {
  organizationId: string;
  teamId: string;
  actorId: string;
  name: string;
  color: string;
  category: string;
}) {
  await assertTeam(input.organizationId, input.teamId);
  if (!isWorkflowCategory(input.category)) {
    throw new DomainValidationError(
      "Choose one of the team's active workflow categories.",
    );
  }
  const valid = validate(input.name, input.color);
  await assertStateNameAvailable(input.teamId, valid.name);
  const rows = await db
    .select({ position: workflowState.position })
    .from(workflowState)
    .where(
      and(
        eq(workflowState.teamId, input.teamId),
        eq(workflowState.category, input.category),
      ),
    )
    .orderBy(asc(workflowState.position));
  const position = rows.length ? (rows.at(-1)?.position ?? 0) + 1 : 0;
  const id = crypto.randomUUID();
  try {
    await db.batch([
      db.insert(workflowState).values({
        id,
        organizationId: input.organizationId,
        teamId: input.teamId,
        category: input.category,
        position,
        isDefault: false,
        ...valid,
      }),
      auditEventInsert({
        organizationId: input.organizationId,
        actorId: input.actorId,
        action: "workflow_state.created",
        entityType: "workflow_state",
        entityId: id,
        metadata: { name: valid.name, category: input.category },
      }),
    ]);
  } catch (error) {
    if (isUniqueViolation(error))
      throw new DomainValidationError(
        "This team already has a state with that name.",
      );
    throw error;
  }
  return { id };
}

export async function updateWorkflowState(input: {
  organizationId: string;
  teamId: string;
  stateId: string;
  actorId: string;
  name: string;
  color: string;
}) {
  const existing = await getState(
    input.organizationId,
    input.teamId,
    input.stateId,
  );
  const valid = validate(input.name, input.color);
  await assertStateNameAvailable(input.teamId, valid.name, input.stateId);
  try {
    await db.batch([
      db
        .update(workflowState)
        .set(valid)
        .where(eq(workflowState.id, input.stateId)),
      auditEventInsert({
        organizationId: input.organizationId,
        actorId: input.actorId,
        action: "workflow_state.updated",
        entityType: "workflow_state",
        entityId: input.stateId,
        metadata: {
          from: { name: existing.name, color: existing.color },
          to: valid,
        },
      }),
    ]);
  } catch (error) {
    if (isUniqueViolation(error))
      throw new DomainValidationError(
        "This team already has a state with that name.",
      );
    throw error;
  }
}

// One batch, both directions of the invariant: every non-target state false,
// the target true. The partial unique index is the database backstop.
export async function setDefaultWorkflowState(input: {
  organizationId: string;
  teamId: string;
  stateId: string;
  actorId: string;
}) {
  const target = await getState(
    input.organizationId,
    input.teamId,
    input.stateId,
  );
  if (target.isDefault) return;
  await db.batch([
    db
      .update(workflowState)
      .set({ isDefault: false })
      .where(
        and(
          eq(workflowState.teamId, input.teamId),
          ne(workflowState.id, input.stateId),
        ),
      ),
    db
      .update(workflowState)
      .set({ isDefault: true })
      .where(eq(workflowState.id, input.stateId)),
    auditEventInsert({
      organizationId: input.organizationId,
      actorId: input.actorId,
      action: "workflow_state.default_changed",
      entityType: "workflow_state",
      entityId: input.stateId,
      metadata: { name: target.name },
    }),
  ]);
}

// Accessible reordering is one explicit step at a time. Positions normalize
// inside the same batch, so legacy duplicate positions cannot make the move
// a no-op.
export async function moveWorkflowState(input: {
  organizationId: string;
  teamId: string;
  stateId: string;
  actorId: string;
  direction: "up" | "down";
}) {
  const target = await getState(
    input.organizationId,
    input.teamId,
    input.stateId,
  );
  const rows = await db
    .select()
    .from(workflowState)
    .where(
      and(
        eq(workflowState.teamId, input.teamId),
        eq(workflowState.category, target.category),
      ),
    );
  const ordered = sortWorkflowStates(rows);
  const index = ordered.findIndex((state) => state.id === input.stateId);
  const swapWith = input.direction === "up" ? index - 1 : index + 1;
  if (index < 0 || swapWith < 0 || swapWith >= ordered.length) {
    throw new DomainValidationError(
      input.direction === "up"
        ? "That state is already first in its category."
        : "That state is already last in its category.",
    );
  }
  const reordered = [...ordered];
  const [moved] = reordered.splice(index, 1);
  if (!moved)
    throw new DomainValidationError("That state does not belong to this team.");
  reordered.splice(swapWith, 0, moved);
  const statements: BatchItem<"pg">[] = reordered.map((state, position) =>
    db
      .update(workflowState)
      .set({ position })
      .where(eq(workflowState.id, state.id)),
  );
  statements.push(
    auditEventInsert({
      organizationId: input.organizationId,
      actorId: input.actorId,
      action: "workflow_state.reordered",
      entityType: "workflow_state",
      entityId: input.stateId,
      metadata: { name: target.name, direction: input.direction },
    }),
  );
  await db.batch(statements as [BatchItem<"pg">, ...BatchItem<"pg">[]]);
}

export async function deleteWorkflowState(input: {
  organizationId: string;
  teamId: string;
  stateId: string;
  actorId: string;
}) {
  const existing = await getState(
    input.organizationId,
    input.teamId,
    input.stateId,
  );
  const [issueRows, categoryRows] = await Promise.all([
    db
      .select({ value: count() })
      .from(issue)
      .where(eq(issue.stateId, input.stateId)),
    db
      .select({ id: workflowState.id })
      .from(workflowState)
      .where(
        and(
          eq(workflowState.teamId, input.teamId),
          eq(workflowState.category, existing.category),
        ),
      ),
  ]);
  const issueCount = issueRows[0]?.value ?? 0;
  if (issueCount > 0) {
    throw new DomainValidationError(
      `This state still has ${issueCount} issue${issueCount === 1 ? "" : "s"}. Move them before deleting it.`,
    );
  }
  if (categoryRows.length <= 1) {
    throw new DomainValidationError(
      "A category cannot lose its last state — the pipeline would stop being truthful.",
    );
  }
  if (existing.isDefault) {
    throw new DomainValidationError(
      "This is the default state. Make another state the default before deleting it.",
    );
  }
  try {
    // Atomic single-statement CTE: deletes ONLY if invariants still hold and
    // records the audit event ONLY when the delete actually happened.
    const auditId = crypto.randomUUID();
    const metadataJson = JSON.stringify({
      name: existing.name,
      category: existing.category,
    });
    const deleted = await db.execute<{ id: string }>(sql`
      WITH deleted AS (
        DELETE FROM ${workflowState}
        WHERE ${workflowState.id} = ${input.stateId}
          AND ${workflowState.organizationId} = ${input.organizationId}
          AND ${workflowState.teamId} = ${input.teamId}
          AND ${workflowState.isDefault} = false
          AND (
            SELECT count(*)
            FROM ${workflowState} ws2
            WHERE ws2.team_id = ${input.teamId}
              AND ws2.category = ${existing.category}
          ) > 1
          AND NOT EXISTS (
            SELECT 1 FROM ${issue} i WHERE i.state_id = ${input.stateId}
          )
        RETURNING ${workflowState.id} AS id
      ),
      audited AS (
        INSERT INTO audit_event (id, organization_id, actor_id, actor_type, action, entity_type, entity_id, metadata)
        SELECT ${auditId}, ${input.organizationId}, ${input.actorId}, 'user', 'workflow_state.deleted', 'workflow_state', deleted.id, ${metadataJson}::jsonb
        FROM deleted
      )
      SELECT id FROM deleted
    `);
    if (deleted.rows.length === 0) {
      throw new DomainValidationError(
        "This state can no longer be deleted because it has issues, is the default state, or is the last state in its category.",
      );
    }
  } catch (error) {
    if (isForeignKeyViolation(error)) {
      throw new DomainValidationError(
        "This state still has issues. Move them before deleting it.",
      );
    }
    throw error;
  }
}
