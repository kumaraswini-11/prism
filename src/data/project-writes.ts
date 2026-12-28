import "server-only";

import { and, eq } from "drizzle-orm";

import { auditEventInsert } from "@/data/audit";
import { DomainValidationError, PermissionDeniedError } from "@/data/errors";
import { assertUserIsWorkspaceMember } from "@/data/membership";
import { db } from "@/db";
import { issue, project, projectUpdate } from "@/db/schema";
import type { ProjectHealthValue } from "@/lib/project-health";
import type { ProjectStatus } from "@/lib/project-status";

// The write half of projects — mutations, invariants, detach semantics.
// Reads live in ./project.ts; the split mirrors issue/issue-writes and
// cycle/cycle-writes.
//
// Detach-never-cascade is the load-bearing promise: deleting a project
// unlinks its issues (they keep existing, simply unassigned to any
// project) while its updates — the project's own history — go with it
// by FK cascade. The difference is the honesty: issues are the team's
// work, updates are the project's memory.

async function getProjectRow(organizationId: string, projectId: string) {
  const rows = await db
    .select()
    .from(project)
    .where(
      and(
        eq(project.organizationId, organizationId),
        eq(project.id, projectId),
      ),
    )
    .limit(1);
  return rows[0] ?? null;
}

// Mutation and audit event in one batch — the change and its record never
// disagree (D11).
export async function createProject({
  organizationId,
  actorId,
  name,
  description,
  icon,
  color,
  leadId,
  targetDate,
}: {
  organizationId: string;
  actorId: string;
  name: string;
  description?: string | null;
  icon?: string | null;
  color?: string | null;
  leadId?: string | null;
  targetDate?: string | null;
}) {
  const trimmedName = name.trim();
  if (!trimmedName) {
    throw new DomainValidationError("A project needs a name.");
  }
  const id = crypto.randomUUID();
  await assertUserIsWorkspaceMember(
    organizationId,
    leadId,
    "The project lead is not a member of this workspace.",
  );
  await db.batch([
    db.insert(project).values({
      id,
      organizationId,
      name: trimmedName,
      description: description?.trim() || null,
      icon: icon ?? null,
      color: color ?? null,
      leadId: leadId ?? null,
      targetDate: targetDate ?? null,
    }),
    auditEventInsert({
      organizationId,
      actorId,
      action: "project.created",
      entityType: "project",
      entityId: id,
      metadata: { name: trimmedName },
    }),
  ]);
  return { id };
}

export async function archiveProject({
  organizationId,
  projectId,
  actorId,
}: {
  organizationId: string;
  projectId: string;
  actorId: string;
}) {
  const existing = await getProjectRow(organizationId, projectId);
  if (!existing) {
    throw new DomainValidationError(
      "That project does not exist in this workspace.",
    );
  }
  if (existing.archivedAt) {
    return;
  }
  await db.batch([
    db
      .update(project)
      .set({ archivedAt: new Date() })
      .where(
        and(
          eq(project.id, projectId),
          eq(project.organizationId, organizationId),
        ),
      ),
    auditEventInsert({
      organizationId,
      actorId,
      action: "project.archived",
      entityType: "project",
      entityId: projectId,
      metadata: { name: existing.name },
    }),
  ]);
}

export async function unarchiveProject({
  organizationId,
  projectId,
  actorId,
}: {
  organizationId: string;
  projectId: string;
  actorId: string;
}) {
  const existing = await getProjectRow(organizationId, projectId);
  if (!existing) {
    throw new DomainValidationError(
      "That project does not exist in this workspace.",
    );
  }
  if (!existing.archivedAt) {
    return;
  }
  await db.batch([
    db
      .update(project)
      .set({ archivedAt: null })
      .where(
        and(
          eq(project.id, projectId),
          eq(project.organizationId, organizationId),
        ),
      ),
    auditEventInsert({
      organizationId,
      actorId,
      action: "project.unarchived",
      entityType: "project",
      entityId: projectId,
      metadata: { name: existing.name },
    }),
  ]);
}

export type UpdateProjectInput = {
  organizationId: string;
  projectId: string;
  actorId: string;
  name?: string;
  description?: string | null;
  icon?: string | null;
  color?: string | null;
  status?: ProjectStatus;
  leadId?: string | null;
  startDate?: string | null;
  targetDate?: string | null;
};

// Edit-everything in one write path — the same fields the create dialog
// starts, plus the lifecycle ones it doesn't. Validation is domain truth:
// a project may not end before it starts, and a name may not be blank.
export async function updateProject(input: UpdateProjectInput) {
  const existing = await getProjectRow(input.organizationId, input.projectId);
  if (!existing) {
    throw new DomainValidationError(
      "That project does not exist in this workspace.",
    );
  }
  if (input.name !== undefined && !input.name.trim()) {
    throw new DomainValidationError("A project needs a name.");
  }
  await assertUserIsWorkspaceMember(
    input.organizationId,
    input.leadId,
    "The project lead is not a member of this workspace.",
  );
  const startDate =
    input.startDate !== undefined ? input.startDate : existing.startDate;
  const targetDate =
    input.targetDate !== undefined ? input.targetDate : existing.targetDate;
  if (startDate && targetDate && startDate > targetDate) {
    throw new DomainValidationError(
      "The project cannot target a date before it starts.",
    );
  }

  const changes: Record<string, unknown> = {};
  if (input.name !== undefined) changes.name = input.name.trim();
  if (input.description !== undefined)
    changes.description = input.description?.trim() || null;
  if (input.icon !== undefined) changes.icon = input.icon;
  if (input.color !== undefined) changes.color = input.color;
  if (input.status !== undefined) changes.status = input.status;
  if (input.leadId !== undefined) changes.leadId = input.leadId;
  if (input.startDate !== undefined) changes.startDate = input.startDate;
  if (input.targetDate !== undefined) changes.targetDate = input.targetDate;
  if (Object.keys(changes).length === 0) {
    return { id: existing.id };
  }

  await db.batch([
    db
      .update(project)
      .set(changes)
      .where(
        and(
          eq(project.organizationId, input.organizationId),
          eq(project.id, input.projectId),
        ),
      ),
    auditEventInsert({
      organizationId: input.organizationId,
      actorId: input.actorId,
      action: "project.updated",
      entityType: "project",
      entityId: input.projectId,
      metadata: {
        name: typeof changes.name === "string" ? changes.name : existing.name,
        fields: Object.keys(changes),
      },
    }),
  ]);
  return { id: existing.id };
}

// Delete with honest detach: the project's issues lose their project link
// in the same batch as the project row disappearing — never a cascade,
// because the team's work is not the project's property. Updates cascade
// by FK: they are the project's memory and meaningless without it.
export async function deleteProject(input: {
  organizationId: string;
  projectId: string;
  actorId: string;
}) {
  const existing = await getProjectRow(input.organizationId, input.projectId);
  if (!existing) {
    throw new DomainValidationError(
      "That project does not exist in this workspace.",
    );
  }
  await db.batch([
    db
      .update(issue)
      .set({ projectId: null })
      .where(
        and(
          eq(issue.organizationId, input.organizationId),
          eq(issue.projectId, input.projectId),
        ),
      ),
    db
      .delete(project)
      .where(
        and(
          eq(project.organizationId, input.organizationId),
          eq(project.id, input.projectId),
        ),
      ),
    auditEventInsert({
      organizationId: input.organizationId,
      actorId: input.actorId,
      action: "project.deleted",
      entityType: "project",
      entityId: input.projectId,
      metadata: { name: existing.name },
    }),
  ]);
}

export async function createProjectUpdate(input: {
  organizationId: string;
  projectId: string;
  actorId: string;
  health: ProjectHealthValue;
  body: string;
}) {
  const existing = await getProjectRow(input.organizationId, input.projectId);
  if (!existing) {
    throw new DomainValidationError(
      "That project does not exist in this workspace.",
    );
  }
  if (!input.body.trim()) {
    throw new DomainValidationError("An update needs something to say.");
  }
  const id = crypto.randomUUID();
  await db.batch([
    db.insert(projectUpdate).values({
      id,
      organizationId: input.organizationId,
      projectId: input.projectId,
      authorId: input.actorId,
      health: input.health,
      body: input.body.trim(),
    }),
    auditEventInsert({
      organizationId: input.organizationId,
      actorId: input.actorId,
      action: "project_update.created",
      entityType: "project_update",
      entityId: id,
      metadata: { projectId: input.projectId, health: input.health },
    }),
  ]);
  return { id };
}

// Delete is ownership-scoped like comments: only the author may delete their
// own update, and the audit trail keeps the memory of it having happened.
export async function deleteProjectUpdate(input: {
  organizationId: string;
  projectUpdateId: string;
  actorId: string;
}) {
  const rows = await db
    .select()
    .from(projectUpdate)
    .where(
      and(
        eq(projectUpdate.organizationId, input.organizationId),
        eq(projectUpdate.id, input.projectUpdateId),
      ),
    )
    .limit(1);
  const existing = rows[0];
  if (!existing) {
    throw new DomainValidationError(
      "That update does not exist in this workspace.",
    );
  }
  if (existing.authorId !== input.actorId) {
    throw new PermissionDeniedError("You can only delete your own updates.");
  }
  await db.batch([
    db
      .delete(projectUpdate)
      .where(
        and(
          eq(projectUpdate.organizationId, input.organizationId),
          eq(projectUpdate.id, input.projectUpdateId),
        ),
      ),
    auditEventInsert({
      organizationId: input.organizationId,
      actorId: input.actorId,
      action: "project_update.deleted",
      entityType: "project_update",
      entityId: input.projectUpdateId,
      metadata: { projectId: existing.projectId },
    }),
  ]);
}
