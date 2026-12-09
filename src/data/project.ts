import "server-only";

import { and, asc, count, eq, inArray, isNotNull, isNull } from "drizzle-orm";
import { cache } from "react";

import { auditEventInsert } from "@/data/audit";
import { db } from "@/db";
import { issue, project, user } from "@/db/schema";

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

// The projects-list read: everything getWorkspaceProjects carries, plus
// what a row needs to be informative at a glance — how many issues the
// project holds and who is involved in them. "Involved" means you created
// or are assigned at least one of the project's issues; there is no project
// membership concept in the schema to read instead.
export const getWorkspaceProjectSummaries = cache(
  async (organizationId: string) => {
    const projects = await getWorkspaceProjects(organizationId);
    if (projects.length === 0) {
      return [];
    }

    const counts = await db
      .select({ projectId: issue.projectId, total: count() })
      .from(issue)
      .where(
        and(
          eq(issue.organizationId, organizationId),
          isNotNull(issue.projectId),
        ),
      )
      .groupBy(issue.projectId);
    const countByProject = new Map(
      counts.map((row) => [row.projectId, row.total]),
    );

    const [assigneeRows, creatorRows] = await Promise.all([
      db
        .selectDistinct({
          projectId: issue.projectId,
          userId: issue.assigneeId,
        })
        .from(issue)
        .where(
          and(
            eq(issue.organizationId, organizationId),
            isNotNull(issue.projectId),
            isNotNull(issue.assigneeId),
          ),
        ),
      db
        .selectDistinct({
          projectId: issue.projectId,
          userId: issue.creatorId,
        })
        .from(issue)
        .where(
          and(
            eq(issue.organizationId, organizationId),
            isNotNull(issue.projectId),
          ),
        ),
    ]);

    const involvedByProject = new Map<string, Set<string>>();
    for (const row of [...assigneeRows, ...creatorRows]) {
      if (!row.projectId || !row.userId) {
        continue;
      }
      const set = involvedByProject.get(row.projectId) ?? new Set<string>();
      set.add(row.userId);
      involvedByProject.set(row.projectId, set);
    }

    const userIds = [
      ...new Set([...involvedByProject.values()].flatMap((set) => [...set])),
    ];
    const users = userIds.length
      ? await db
          .select({ id: user.id, name: user.name, image: user.image })
          .from(user)
          .where(inArray(user.id, userIds))
      : [];
    const userById = new Map(users.map((row) => [row.id, row]));

    return projects.map((row) => ({
      ...row,
      issueCount: countByProject.get(row.id) ?? 0,
      // The lead is involved by definition — they own the outcome even
      // before a single issue exists.
      involved: [
        ...new Set(
          [row.leadId, ...(involvedByProject.get(row.id) ?? [])].filter(
            (userId): userId is string => Boolean(userId),
          ),
        ),
      ]
        .map((userId) => userById.get(userId))
        .filter((entry): entry is NonNullable<typeof entry> => Boolean(entry)),
    }));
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

export async function unarchiveProject({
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
      metadata: { name },
    }),
  ]);
}
