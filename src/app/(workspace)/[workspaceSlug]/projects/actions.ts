"use server";

import { refresh } from "next/cache";
import { z } from "zod";

import {
  archiveProject,
  createProject,
  getProjectById,
  unarchiveProject,
} from "@/data/project";
import {
  createProjectUpdate,
  deleteProject,
  deleteProjectUpdate,
  updateProject,
} from "@/data/project-writes";
import { requireWorkspacePermission, toActionError } from "@/data/workspace";
import {
  createProjectSchema,
  projectDateSchema,
  projectDescriptionSchema,
  projectNameSchema,
} from "@/features/project/schemas";
import { isEntityColor, isEntityIcon } from "@/lib/entity-icon";
import { PROJECT_STATUS_VALUES } from "@/lib/project-status";

// Thin by architecture rule: validate, authorize, delegate, refresh. All
// logic — including the atomic audit event — lives in the DAL.
export async function createProjectAction(slug: string, values: unknown) {
  const parsed = createProjectSchema.safeParse(values);
  if (!parsed.success) {
    const flattened = z.flattenError(parsed.error);
    return {
      error: "Check the highlighted fields.",
      fieldErrors: flattened.fieldErrors,
    };
  }
  try {
    const { workspace, session } = await requireWorkspacePermission(slug, {
      project: ["create"],
    });
    const result = await createProject({
      organizationId: workspace.id,
      actorId: session.user.id,
      name: parsed.data.name,
      description: parsed.data.description || null,
      icon: parsed.data.icon ?? null,
      color: parsed.data.color ?? null,
      targetDate: parsed.data.targetDate || null,
    });
    refresh();
    return { ok: true as const, id: result.id };
  } catch (error) {
    return toActionError(error);
  }
}

// Archive is update-grade, not delete-grade: the project drops out of every
// list and picker, its issues keep their project link, and the direct URL
// still resolves. The audit write is atomic with the mutation in the DAL.
export async function archiveProjectAction(slug: string, projectId: string) {
  try {
    const { workspace, session } = await requireWorkspacePermission(slug, {
      project: ["update"],
    });
    const project = await getProjectById(workspace.id, projectId);
    if (!project) {
      return { error: "That project does not exist in this workspace." };
    }
    if (project.archivedAt) {
      return { ok: true as const };
    }
    await archiveProject({
      organizationId: workspace.id,
      projectId: project.id,
      actorId: session.user.id,
      name: project.name,
    });
    refresh();
    return { ok: true as const };
  } catch (error) {
    return toActionError(error);
  }
}

// Restore is the same permission grade as archive — reversible actions
// must not be gated harder than the action they reverse.
export async function unarchiveProjectAction(slug: string, projectId: string) {
  try {
    const { workspace, session } = await requireWorkspacePermission(slug, {
      project: ["update"],
    });
    const project = await getProjectById(workspace.id, projectId);
    if (!project) {
      return { error: "That project does not exist in this workspace." };
    }
    if (!project.archivedAt) {
      return { ok: true as const };
    }
    await unarchiveProject({
      organizationId: workspace.id,
      projectId: project.id,
      actorId: session.user.id,
      name: project.name,
    });
    refresh();
    return { ok: true as const };
  } catch (error) {
    return toActionError(error);
  }
}

const updateProjectSchema = z.object({
  projectId: z.string().min(1),
  name: projectNameSchema.optional(),
  description: projectDescriptionSchema.nullish(),
  icon: z
    .custom<string>((value) => typeof value === "string" && isEntityIcon(value))
    .nullish(),
  color: z
    .custom<string>(
      (value) => typeof value === "string" && isEntityColor(value),
    )
    .nullish(),
  status: z.enum(PROJECT_STATUS_VALUES).optional(),
  leadId: z.string().min(1).nullish(),
  startDate: projectDateSchema.nullish(),
  targetDate: projectDateSchema.nullish(),
});

export async function updateProjectAction(slug: string, values: unknown) {
  const parsed = updateProjectSchema.safeParse(values);
  if (!parsed.success) {
    return { error: "Check the highlighted fields." };
  }
  try {
    const { workspace, session } = await requireWorkspacePermission(slug, {
      project: ["update"],
    });
    const { projectId, ...fields } = parsed.data;
    await updateProject({
      organizationId: workspace.id,
      projectId,
      actorId: session.user.id,
      ...fields,
    });
    refresh();
    return { ok: true as const };
  } catch (error) {
    return toActionError(error);
  }
}

export async function deleteProjectAction(slug: string, projectId: string) {
  try {
    const { workspace, session } = await requireWorkspacePermission(slug, {
      project: ["delete"],
    });
    await deleteProject({
      organizationId: workspace.id,
      projectId,
      actorId: session.user.id,
    });
    refresh();
    return { ok: true as const };
  } catch (error) {
    return toActionError(error);
  }
}

const createUpdateSchema = z.object({
  projectId: z.string().min(1),
  health: z.enum(["on_track", "at_risk", "off_track"]),
  body: z.string().min(1),
});

export async function createProjectUpdateAction(slug: string, values: unknown) {
  const parsed = createUpdateSchema.safeParse(values);
  if (!parsed.success) {
    return { error: "An update needs a health marker and something to say." };
  }
  try {
    const { workspace, session } = await requireWorkspacePermission(slug, {
      project: ["update"],
    });
    await createProjectUpdate({
      organizationId: workspace.id,
      projectId: parsed.data.projectId,
      actorId: session.user.id,
      health: parsed.data.health,
      body: parsed.data.body,
    });
    refresh();
    return { ok: true as const };
  } catch (error) {
    return toActionError(error);
  }
}

export async function deleteProjectUpdateAction(
  slug: string,
  projectUpdateId: string,
) {
  try {
    const { workspace, session } = await requireWorkspacePermission(slug, {
      project: ["update"],
    });
    await deleteProjectUpdate({
      organizationId: workspace.id,
      projectUpdateId,
      actorId: session.user.id,
    });
    refresh();
    return { ok: true as const };
  } catch (error) {
    return toActionError(error);
  }
}
