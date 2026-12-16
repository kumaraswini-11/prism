import "server-only";

import {
  and,
  asc,
  count,
  desc,
  eq,
  inArray,
  isNotNull,
  isNull,
  notInArray,
  sql,
} from "drizzle-orm";
import { cache } from "react";

import { auditEventInsert } from "@/data/audit";
import { assertUserIsWorkspaceMember } from "@/data/membership";
import { db } from "@/db";
import {
  issue,
  project,
  projectUpdate,
  user,
  workflowState,
} from "@/db/schema";

// Live projects first — archived ones stay resolvable by direct link but
// leave the nav and pickers (D9).
export const getWorkspaceProjects = cache(async (organizationId: string) => {
  return db
    .select({
      id: project.id,
      name: project.name,
      description: project.description,
      icon: project.icon,
      color: project.color,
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

// Sidebar quick-access read, deliberately lean. Semantics: active work only
// (completed/canceled projects have nowhere to go in daily navigation),
// alphabetical because quick-access rows live in spatial memory — a recency
// ordering would reshuffle the row positions under the user's muscle memory.
// The cap follows the teams scale answer: projects outgrow teams, so rows
// truncate at 7 with the index one click away via the "All projects" tail.
// Pinning/favorites is the enterprise answer if truncation ever bites.
export const SIDEBAR_PROJECT_LIMIT = 7;

export const getSidebarProjects = cache(async (organizationId: string) => {
  const rows = await db
    .select({
      id: project.id,
      name: project.name,
      icon: project.icon,
      color: project.color,
    })
    .from(project)
    .where(
      and(
        eq(project.organizationId, organizationId),
        isNull(project.archivedAt),
        notInArray(project.status, ["completed", "canceled"]),
      ),
    )
    .orderBy(asc(project.name))
    .limit(SIDEBAR_PROJECT_LIMIT + 1);
  return {
    projects: rows.slice(0, SIDEBAR_PROJECT_LIMIT),
    hasMore: rows.length > SIDEBAR_PROJECT_LIMIT,
  };
});

export const getProjectById = cache(
  async (organizationId: string, projectId: string) => {
    const rows = await db
      .select({
        id: project.id,
        name: project.name,
        description: project.description,
        icon: project.icon,
        color: project.color,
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

// Workspace-home project window. Only live, non-terminal projects belong on
// an operational dashboard. Progress is aggregated for the visible ids, and
// health is the latest update marker selected in the same database round
// trip — no stored copies, no per-row application queries.
export const getHomeProjectWindow = cache(
  async (organizationId: string, limit = 6) => {
    const rows = await db
      .select({
        id: project.id,
        name: project.name,
        icon: project.icon,
        color: project.color,
        status: project.status,
        targetDate: project.targetDate,
      })
      .from(project)
      .where(
        and(
          eq(project.organizationId, organizationId),
          isNull(project.archivedAt),
          inArray(project.status, ["backlog", "planned", "started", "paused"]),
        ),
      )
      .orderBy(asc(project.targetDate), desc(project.createdAt))
      .limit(limit + 1);

    const visible = rows.slice(0, limit);
    if (visible.length === 0) {
      return { items: [], hasMore: false };
    }
    const projectIds = visible.map((row) => row.id);
    const [progressRows, healthRows] = await Promise.all([
      db
        .select({
          projectId: issue.projectId,
          total: count(),
          done: count(
            sql`case when ${workflowState.category} = 'completed' then 1 end`,
          ),
        })
        .from(issue)
        .innerJoin(workflowState, eq(workflowState.id, issue.stateId))
        .where(
          and(
            eq(issue.organizationId, organizationId),
            inArray(issue.projectId, projectIds),
            sql`${workflowState.category} != 'canceled'`,
          ),
        )
        .groupBy(issue.projectId),
      // DISTINCT ON keeps the database doing the latest-update selection for
      // only the visible projects — no correlated subquery, no unbounded scan
      // of update history, and no outer-table qualification ambiguity.
      db
        .selectDistinctOn([projectUpdate.projectId], {
          projectId: projectUpdate.projectId,
          health: projectUpdate.health,
        })
        .from(projectUpdate)
        .where(
          and(
            eq(projectUpdate.organizationId, organizationId),
            inArray(projectUpdate.projectId, projectIds),
          ),
        )
        .orderBy(projectUpdate.projectId, desc(projectUpdate.createdAt)),
    ]);
    const progressByProject = new Map(
      progressRows.map((row) => {
        const percent =
          row.total === 0 ? null : Math.round((row.done / row.total) * 100);
        return [row.projectId, { ...row, percent }];
      }),
    );
    const healthByProject = new Map(
      healthRows.map((row) => [row.projectId, row.health]),
    );

    return {
      items: visible.map((row) => ({
        ...row,
        latestHealth: healthByProject.get(row.id) ?? null,
        progress: progressByProject.get(row.id) ?? {
          total: 0,
          done: 0,
          percent: null,
        },
      })),
      hasMore: rows.length > limit,
    };
  },
);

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
      name,
      description: description ?? null,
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

// Progress is computed, never stored — a stored copy would drift the
// moment an issue moved, and the drift would be invisible. Done means the
// issue sits in a completed-category state; canceled issues are excluded
// from the denominator entirely, because canceled work is not undelivered
// work — counting it as unfinished would punish scoping decisions.
export const getProjectProgress = cache(
  async (organizationId: string, projectId: string) => {
    const rows = await db
      .select({
        total: count(),
        done: count(
          sql`CASE WHEN ${workflowState.category} = 'completed' THEN 1 END`,
        ),
        active: count(
          sql`CASE WHEN ${workflowState.category} IN ('started', 'unstarted', 'backlog') THEN 1 END`,
        ),
      })
      .from(issue)
      .innerJoin(workflowState, eq(workflowState.id, issue.stateId))
      .where(
        and(
          eq(issue.organizationId, organizationId),
          eq(issue.projectId, projectId),
          sql`${workflowState.category} != 'canceled'`,
        ),
      );
    const row = rows[0];
    if (!row || row.total === 0) {
      return { total: 0, done: 0, active: 0, percent: null };
    }
    return {
      total: row.total,
      done: row.done,
      active: row.active,
      percent: Math.round((row.done / row.total) * 100),
    };
  },
);

// Newest first — the pin is the ordering, not a flag. authorId null means
// the author left or was removed; the update itself is project history.
export const getProjectUpdates = cache(
  async (organizationId: string, projectId: string) => {
    return db
      .select({
        id: projectUpdate.id,
        health: projectUpdate.health,
        body: projectUpdate.body,
        createdAt: projectUpdate.createdAt,
        authorId: projectUpdate.authorId,
        authorName: user.name,
      })
      .from(projectUpdate)
      .leftJoin(user, eq(user.id, projectUpdate.authorId))
      .where(
        and(
          eq(projectUpdate.organizationId, organizationId),
          eq(projectUpdate.projectId, projectId),
        ),
      )
      .orderBy(desc(projectUpdate.createdAt));
  },
);
