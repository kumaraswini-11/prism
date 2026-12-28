import "server-only";

import { and, eq, ne, sql } from "drizzle-orm";

import {
  assertTeamInWorkspace,
  isUniqueViolation,
  validateNameAndColor,
} from "@/data/_guards";
import { auditEventInsert } from "@/data/audit";
import { DomainValidationError } from "@/data/errors";
import { db } from "@/db";
import { label } from "@/db/schema";

function validateLabelInput(name: string, color: string) {
  return validateNameAndColor(name, color, "A label needs a name.");
}

async function assertScope(input: {
  organizationId: string;
  teamId: string | null;
}) {
  if (!input.teamId) return;
  await assertTeamInWorkspace(input.organizationId, input.teamId, {
    allowArchived: true,
  });
}

async function assertNameAvailable(input: {
  organizationId: string;
  teamId: string | null;
  name: string;
  excludeId?: string;
}) {
  const conditions = [
    eq(label.organizationId, input.organizationId),
    sql`lower(${label.name}) = ${input.name.toLowerCase()}`,
    input.teamId
      ? eq(label.teamId, input.teamId)
      : sql`${label.teamId} is null`,
  ];
  if (input.excludeId) conditions.push(ne(label.id, input.excludeId));
  const rows = await db
    .select({ id: label.id })
    .from(label)
    .where(and(...conditions))
    .limit(1);
  if (rows[0]) {
    throw new DomainValidationError(
      input.teamId
        ? "That team already has a label with this name."
        : "The workspace already has a label with this name.",
    );
  }
}

export async function createLabel(input: {
  organizationId: string;
  teamId: string | null;
  actorId: string;
  name: string;
  color: string;
}) {
  const valid = validateLabelInput(input.name, input.color);
  await assertScope(input);
  await assertNameAvailable({ ...input, name: valid.name });
  const id = crypto.randomUUID();
  try {
    await db.batch([
      db.insert(label).values({
        id,
        organizationId: input.organizationId,
        teamId: input.teamId,
        ...valid,
      }),
      auditEventInsert({
        organizationId: input.organizationId,
        actorId: input.actorId,
        action: "label.created",
        entityType: "label",
        entityId: id,
        metadata: { name: valid.name, teamId: input.teamId },
      }),
    ]);
  } catch (error) {
    if (isUniqueViolation(error))
      throw new DomainValidationError(
        "A label with this name already exists here.",
      );
    throw error;
  }
  return { id };
}

export async function updateLabel(input: {
  organizationId: string;
  labelId: string;
  actorId: string;
  name: string;
  color: string;
}) {
  const rows = await db
    .select()
    .from(label)
    .where(
      and(
        eq(label.organizationId, input.organizationId),
        eq(label.id, input.labelId),
      ),
    )
    .limit(1);
  const existing = rows[0];
  if (!existing)
    throw new DomainValidationError(
      "That label does not exist in this workspace.",
    );
  const valid = validateLabelInput(input.name, input.color);
  await assertNameAvailable({
    organizationId: input.organizationId,
    teamId: existing.teamId,
    name: valid.name,
    excludeId: input.labelId,
  });
  try {
    await db.batch([
      db
        .update(label)
        .set(valid)
        .where(
          and(
            eq(label.organizationId, input.organizationId),
            eq(label.id, input.labelId),
          ),
        ),
      auditEventInsert({
        organizationId: input.organizationId,
        actorId: input.actorId,
        action: "label.updated",
        entityType: "label",
        entityId: input.labelId,
        metadata: {
          from: { name: existing.name, color: existing.color },
          to: valid,
        },
      }),
    ]);
  } catch (error) {
    if (isUniqueViolation(error))
      throw new DomainValidationError(
        "A label with this name already exists here.",
      );
    throw error;
  }
}

// Deletion detaches honestly: issue_label's composite FK cascades, so issues
// keep existing and simply lose the label. Mutation and audit are one batch.
export async function deleteLabel(input: {
  organizationId: string;
  labelId: string;
  actorId: string;
}) {
  const rows = await db
    .select()
    .from(label)
    .where(
      and(
        eq(label.organizationId, input.organizationId),
        eq(label.id, input.labelId),
      ),
    )
    .limit(1);
  const existing = rows[0];
  if (!existing)
    throw new DomainValidationError(
      "That label does not exist in this workspace.",
    );
  await db.batch([
    db
      .delete(label)
      .where(
        and(
          eq(label.organizationId, input.organizationId),
          eq(label.id, input.labelId),
        ),
      ),
    auditEventInsert({
      organizationId: input.organizationId,
      actorId: input.actorId,
      action: "label.deleted",
      entityType: "label",
      entityId: input.labelId,
      metadata: { name: existing.name, teamId: existing.teamId },
    }),
  ]);
}
