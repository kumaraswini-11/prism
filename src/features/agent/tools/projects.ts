import "server-only";

import { z } from "zod";

import { getProjectProgress, getProjectUpdates } from "@/data/project";
import {
  archiveProject,
  createProject,
  createProjectUpdate,
  deleteProject,
  unarchiveProject,
  updateProject,
} from "@/data/project-writes";
import {
  checkPermissionOrError,
  logAiToolAudit,
  resolveProjectOrError,
  untrusted,
} from "@/features/agent/tools/helpers";
import type {
  AgentExecutionContext,
  ToolExecutionResult,
  ToolProposalPreview,
} from "@/features/agent/tools/types";
import { PROJECT_HEALTH_VALUES } from "@/lib/project-health";
import {
  PROJECT_STATUS_VALUES,
  type ProjectStatus,
} from "@/lib/project-status";

function projectHref(workspaceSlug: string, projectId: string) {
  return `/${workspaceSlug}/projects/${projectId}`;
}

export const getProjectToolSchema = z.object({
  projectIdOrName: z.string().trim().min(1).max(120),
});

export const createProjectToolSchema = z.object({
  name: z.string().trim().min(1).max(120),
  description: z.string().max(4000).optional(),
  targetDate: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .optional(),
});

export const updateProjectToolSchema = z.object({
  projectIdOrName: z.string().trim().min(1).max(120),
  name: z.string().trim().min(1).max(120).optional(),
  description: z.string().max(4000).optional(),
  status: z.enum(PROJECT_STATUS_VALUES).optional(),
  targetDate: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .optional(),
});

export const createProjectUpdateToolSchema = z.object({
  projectIdOrName: z.string().trim().min(1).max(120),
  health: z.enum(PROJECT_HEALTH_VALUES),
  body: z.string().trim().min(1).max(4000),
});

export const archiveProjectToolSchema = z.object({
  projectIdOrName: z.string().trim().min(1).max(120),
});

export const deleteProjectToolSchema = z.object({
  projectIdOrName: z.string().trim().min(1).max(120),
});

export async function runGetProject(
  ctx: AgentExecutionContext,
  args: z.infer<typeof getProjectToolSchema>,
) {
  const resolved = await resolveProjectOrError(
    ctx.organizationId,
    args.projectIdOrName,
  );
  if (!resolved.ok) {
    return { data: { found: false, message: resolved.error }, citations: [] };
  }
  const p = resolved.project;
  const [progress, updates] = await Promise.all([
    getProjectProgress(ctx.organizationId, p.id),
    getProjectUpdates(ctx.organizationId, p.id, 5),
  ]);
  return {
    data: untrusted({
      found: true,
      id: p.id,
      name: p.name,
      description: p.description,
      status: p.status,
      lead: p.leadName,
      startDate: p.startDate,
      targetDate: p.targetDate,
      archived: Boolean(p.archivedAt),
      progress,
      recentUpdates: updates.items.map((u) => ({
        health: u.health,
        body: u.body,
        author: u.authorName,
        createdAt: u.createdAt.toISOString(),
      })),
    }),
    citations: [
      {
        id: `cite-project-${p.id}`,
        label: p.name,
        href: projectHref(ctx.workspaceSlug, p.id),
        kind: "project" as const,
      },
    ],
  };
}

export async function previewCreateProject(
  ctx: AgentExecutionContext,
  args: z.infer<typeof createProjectToolSchema>,
): Promise<ToolProposalPreview | { error: string }> {
  const denied = await checkPermissionOrError(
    ctx,
    "project",
    "create",
    "create projects",
  );
  if (denied) return { error: denied };
  const changes: { field: string; to: string }[] = [
    { field: "Name", to: args.name },
  ];
  if (args.targetDate) {
    changes.push({ field: "Target date", to: args.targetDate });
  }
  return {
    title: `Create project "${args.name}"`,
    summary: args.description?.slice(0, 140) || "New workspace project",
    changes,
    normalizedArgs: {
      name: args.name,
      description: args.description ?? null,
      targetDate: args.targetDate ?? null,
    },
  };
}

export async function executeCreateProject(
  ctx: AgentExecutionContext,
  args: Record<string, unknown>,
  proposalId?: string,
): Promise<ToolExecutionResult> {
  const denied = await checkPermissionOrError(
    ctx,
    "project",
    "create",
    "create projects",
  );
  if (denied) return { ok: false, summary: denied };
  const name = String(args.name ?? "");
  const created = await createProject({
    organizationId: ctx.organizationId,
    actorId: ctx.userId,
    name,
    description:
      typeof args.description === "string" ? args.description : undefined,
    targetDate:
      typeof args.targetDate === "string" ? args.targetDate : undefined,
  });
  await logAiToolAudit({
    ctx,
    toolName: "create_project",
    entityType: "project",
    entityId: created.id,
    proposalId,
    metadata: { name },
  });
  return {
    ok: true,
    summary: `Created project "${name}".`,
    data: { id: created.id, name },
    citations: [
      {
        id: `cite-project-${created.id}`,
        label: name,
        href: projectHref(ctx.workspaceSlug, created.id),
        kind: "project",
      },
    ],
    uiActions: [{ type: "refresh" }],
    undoAvailable: false,
  };
}

export async function previewUpdateProject(
  ctx: AgentExecutionContext,
  args: z.infer<typeof updateProjectToolSchema>,
): Promise<ToolProposalPreview | { error: string }> {
  const denied = await checkPermissionOrError(
    ctx,
    "project",
    "update",
    "update projects",
  );
  if (denied) return { error: denied };
  const resolved = await resolveProjectOrError(
    ctx.organizationId,
    args.projectIdOrName,
  );
  if (!resolved.ok) return { error: resolved.error };
  const p = resolved.project;
  const changes: { field: string; from?: string; to: string }[] = [];
  const normalized: Record<string, unknown> = { projectId: p.id, name: p.name };
  if (args.name !== undefined && args.name !== p.name) {
    normalized.nextName = args.name;
    changes.push({ field: "Name", from: p.name, to: args.name });
  }
  if (args.description !== undefined) {
    normalized.description = args.description;
    changes.push({ field: "Description", to: "Updated description" });
  }
  if (args.status !== undefined && args.status !== p.status) {
    normalized.status = args.status;
    changes.push({ field: "Status", from: p.status, to: args.status });
  }
  if (args.targetDate !== undefined && args.targetDate !== p.targetDate) {
    normalized.targetDate = args.targetDate;
    changes.push({
      field: "Target date",
      from: p.targetDate ?? "None",
      to: args.targetDate,
    });
  }
  if (changes.length === 0) {
    return { error: `Project "${p.name}" already matches those values.` };
  }
  return {
    title: `Update project "${p.name}"`,
    summary: "Apply project field updates",
    changes,
    normalizedArgs: normalized,
  };
}

export async function executeUpdateProject(
  ctx: AgentExecutionContext,
  args: Record<string, unknown>,
  proposalId?: string,
): Promise<ToolExecutionResult> {
  const denied = await checkPermissionOrError(
    ctx,
    "project",
    "update",
    "update projects",
  );
  if (denied) return { ok: false, summary: denied };
  const projectId = String(args.projectId ?? "");
  const resolved = await resolveProjectOrError(ctx.organizationId, projectId);
  if (!resolved.ok) return { ok: false, summary: resolved.error };
  const existing = resolved.project;
  const previousState: Record<string, unknown> = {
    projectId: existing.id,
    name: existing.name,
    description: existing.description,
    status: existing.status,
    targetDate: existing.targetDate,
  };
  await updateProject({
    organizationId: ctx.organizationId,
    projectId: existing.id,
    actorId: ctx.userId,
    ...(typeof args.nextName === "string" ? { name: args.nextName } : {}),
    ...(typeof args.description === "string"
      ? { description: args.description }
      : {}),
    ...(typeof args.status === "string"
      ? { status: args.status as ProjectStatus }
      : {}),
    ...(typeof args.targetDate === "string"
      ? { targetDate: args.targetDate }
      : {}),
  });
  const displayName =
    typeof args.nextName === "string" ? args.nextName : existing.name;
  await logAiToolAudit({
    ctx,
    toolName: "update_project",
    entityType: "project",
    entityId: existing.id,
    proposalId,
    metadata: { name: displayName },
  });
  return {
    ok: true,
    summary: `Updated project "${displayName}".`,
    previousState,
    citations: [
      {
        id: `cite-project-${existing.id}`,
        label: displayName,
        href: projectHref(ctx.workspaceSlug, existing.id),
        kind: "project",
      },
    ],
    uiActions: [{ type: "refresh" }],
    undoAvailable: true,
  };
}

export async function undoUpdateProject(
  ctx: AgentExecutionContext,
  previousState: Record<string, unknown>,
  proposalId: string,
): Promise<ToolExecutionResult> {
  const denied = await checkPermissionOrError(
    ctx,
    "project",
    "update",
    "update projects",
  );
  if (denied) return { ok: false, summary: denied };
  const projectId = String(previousState.projectId ?? "");
  await updateProject({
    organizationId: ctx.organizationId,
    projectId,
    actorId: ctx.userId,
    name:
      typeof previousState.name === "string" ? previousState.name : undefined,
    description:
      typeof previousState.description === "string" ||
      previousState.description === null
        ? previousState.description
        : undefined,
    status:
      typeof previousState.status === "string"
        ? (previousState.status as ProjectStatus)
        : undefined,
    targetDate:
      typeof previousState.targetDate === "string" ||
      previousState.targetDate === null
        ? previousState.targetDate
        : undefined,
  });
  await logAiToolAudit({
    ctx,
    toolName: "update_project",
    action: "ai.proposal_undone",
    entityType: "project",
    entityId: projectId,
    proposalId,
  });
  return {
    ok: true,
    summary: `Reverted project "${String(previousState.name ?? "")}".`,
    uiActions: [{ type: "refresh" }],
  };
}

export async function previewCreateProjectUpdate(
  ctx: AgentExecutionContext,
  args: z.infer<typeof createProjectUpdateToolSchema>,
): Promise<ToolProposalPreview | { error: string }> {
  const denied = await checkPermissionOrError(
    ctx,
    "project",
    "update",
    "post project updates",
  );
  if (denied) return { error: denied };
  const resolved = await resolveProjectOrError(
    ctx.organizationId,
    args.projectIdOrName,
  );
  if (!resolved.ok) return { error: resolved.error };
  return {
    title: `Post update on "${resolved.project.name}"`,
    summary: args.body.slice(0, 140),
    changes: [{ field: "Health", to: args.health }],
    normalizedArgs: {
      projectId: resolved.project.id,
      projectName: resolved.project.name,
      health: args.health,
      body: args.body,
    },
  };
}

export async function executeCreateProjectUpdate(
  ctx: AgentExecutionContext,
  args: Record<string, unknown>,
  proposalId?: string,
): Promise<ToolExecutionResult> {
  const denied = await checkPermissionOrError(
    ctx,
    "project",
    "update",
    "post project updates",
  );
  if (denied) return { ok: false, summary: denied };
  const projectId = String(args.projectId ?? "");
  const projectName = String(args.projectName ?? "");
  const health = String(
    args.health ?? "on_track",
  ) as (typeof PROJECT_HEALTH_VALUES)[number];
  const created = await createProjectUpdate({
    organizationId: ctx.organizationId,
    projectId,
    actorId: ctx.userId,
    health,
    body: String(args.body ?? ""),
  });
  await logAiToolAudit({
    ctx,
    toolName: "create_project_update",
    entityType: "project_update",
    entityId: created.id,
    proposalId,
    metadata: { projectId, health },
  });
  return {
    ok: true,
    summary: `Posted ${health.replace("_", " ")} update on "${projectName}".`,
    citations: [
      {
        id: `cite-project-${projectId}`,
        label: projectName,
        href: projectHref(ctx.workspaceSlug, projectId),
        kind: "update",
      },
    ],
    uiActions: [{ type: "refresh" }],
    undoAvailable: false,
  };
}

export async function previewArchiveProject(
  ctx: AgentExecutionContext,
  args: z.infer<typeof archiveProjectToolSchema>,
  archive: boolean,
): Promise<ToolProposalPreview | { error: string }> {
  const denied = await checkPermissionOrError(
    ctx,
    "project",
    "update",
    archive ? "archive projects" : "unarchive projects",
  );
  if (denied) return { error: denied };
  const resolved = await resolveProjectOrError(
    ctx.organizationId,
    args.projectIdOrName,
  );
  if (!resolved.ok) return { error: resolved.error };
  return {
    title: `${archive ? "Archive" : "Restore"} project "${resolved.project.name}"`,
    summary: archive
      ? "Hides the project from active navigation without deleting its issues."
      : "Restores the project back into active navigation.",
    changes: [
      {
        field: "Status",
        from: archive ? "Active" : "Archived",
        to: archive ? "Archived" : "Active",
      },
    ],
    normalizedArgs: {
      projectId: resolved.project.id,
      projectName: resolved.project.name,
      archive,
    },
  };
}

export async function executeArchiveProject(
  ctx: AgentExecutionContext,
  args: Record<string, unknown>,
  proposalId?: string,
  options?: { isUndo?: boolean },
): Promise<ToolExecutionResult> {
  const denied = await checkPermissionOrError(
    ctx,
    "project",
    "update",
    "update projects",
  );
  if (denied) return { ok: false, summary: denied };
  const projectId = String(args.projectId ?? "");
  const projectName = String(args.projectName ?? "");
  const archive = Boolean(args.archive);
  if (archive) {
    await archiveProject({
      organizationId: ctx.organizationId,
      projectId,
      actorId: ctx.userId,
    });
  } else {
    await unarchiveProject({
      organizationId: ctx.organizationId,
      projectId,
      actorId: ctx.userId,
    });
  }
  await logAiToolAudit({
    ctx,
    toolName: archive ? "archive_project" : "unarchive_project",
    action: options?.isUndo ? "ai.proposal_undone" : "ai.tool_executed",
    entityType: "project",
    entityId: projectId,
    proposalId,
    metadata: { name: projectName, archive },
  });
  return {
    ok: true,
    summary: `${options?.isUndo ? "Reverted" : archive ? "Archived" : "Restored"} project "${projectName}".`,
    previousState: { projectId, projectName, archive: !archive },
    uiActions: [{ type: "refresh" }],
    undoAvailable: !options?.isUndo,
  };
}

export async function previewDeleteProject(
  ctx: AgentExecutionContext,
  args: z.infer<typeof deleteProjectToolSchema>,
): Promise<ToolProposalPreview | { error: string }> {
  const denied = await checkPermissionOrError(
    ctx,
    "project",
    "delete",
    "delete projects",
  );
  if (denied) return { error: denied };
  const resolved = await resolveProjectOrError(
    ctx.organizationId,
    args.projectIdOrName,
  );
  if (!resolved.ok) return { error: resolved.error };
  return {
    title: `Delete project "${resolved.project.name}"`,
    summary:
      "Issues will be detached (kept intact), while project updates will be permanently deleted.",
    changes: [{ field: "Action", to: "Permanent delete" }],
    normalizedArgs: {
      projectId: resolved.project.id,
      projectName: resolved.project.name,
    },
  };
}

export async function executeDeleteProject(
  ctx: AgentExecutionContext,
  args: Record<string, unknown>,
  proposalId?: string,
): Promise<ToolExecutionResult> {
  const denied = await checkPermissionOrError(
    ctx,
    "project",
    "delete",
    "delete projects",
  );
  if (denied) return { ok: false, summary: denied };
  const projectId = String(args.projectId ?? "");
  const projectName = String(args.projectName ?? "");
  await deleteProject({
    organizationId: ctx.organizationId,
    projectId,
    actorId: ctx.userId,
  });
  await logAiToolAudit({
    ctx,
    toolName: "delete_project",
    entityType: "project",
    entityId: projectId,
    proposalId,
    metadata: { name: projectName },
  });
  return {
    ok: true,
    summary: `Permanently deleted project "${projectName}".`,
    uiActions: [{ type: "refresh" }],
    undoAvailable: false,
  };
}
