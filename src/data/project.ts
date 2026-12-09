import "server-only";

import { and, asc, eq, isNull } from "drizzle-orm";
import { cache } from "react";

import { auditEventInsert } from "@/data/audit";
import { db } from "@/db";
import { project, user } from "@/db/schema";

// Live projects first — archived ones stay resolvable by direct link but
// leave the nav and pickers (D9).
export const getWorkspaceProjects = cache(async (organizationId: string) => {
  return db
    .select({
      id: project.id,
      name: project.name,
      description: project.description,
      status: project.status,
      leadId: project.leadId,
      leadName: user.name,
      startDate: project.startDate,
      targetDate: project.targetDate,
      createdAt: project.createdAt,
    })
    .from(project)
    .leftJoin(user, eq(user.id, project.leadId))
    .where(
      and(
        eq(project.organizationId, organizationId),
        isNull(project.archivedAt),
      ),
    )
    .orderBy(asc(project.name));
});

export const getProjectById = cache(
  async (organizationId: string, projectId: string) => {
    const rows = await db
      .select({
        id: project.id,
        name: project.name,
        description: project.description,
        status: project.status,
        leadId: project.leadId,
        leadName: user.name,
        startDate: project.startDate,
        targetDate: project.targetDate,
        archivedAt: project.archivedAt,
        createdAt: project.createdAt,
      })
      .from(project)
      .leftJoin(user, eq(user.id, project.leadId))
      .where(
        and(
          eq(project.organizationId, organizationId),
          eq(project.id, projectId),
        ),
      )
      .limit(1);
    return rows[0] ?? null;
  },
);

// Mutation and audit event in one batch — the change and its record never
// disagree (D11).
export async function createProject({
  organizationId,
  actorId,
  name,
  description,
  leadId,
  targetDate,
}: {
  organizationId: string;
  actorId: string;
  name: string;
  description?: string | null;
  leadId?: string | null;
  targetDate?: string | null;
}) {
  const id = crypto.randomUUID();
  await db.batch([
    db.insert(project).values({
      id,
      organizationId,
      name,
      description: description ?? null,
      leadId: leadId ?? null,
      targetDate: targetDate ?? null,
    }),
    auditEventInsert({
      organizationId,
      actorId,
      action: "project.created",
      entityType: "project",
      entityId: id,
      metadata: { name },
    }),
  ]);
  return { id };
}

export async function archiveProject({
  organizationId,
  projectId,
  actorId,
  name,
}: {
  organizationId: string;
  projectId: string;
  actorId: string;
  name: string;
}) {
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
      metadata: { name },
    }),
  ]);
}
