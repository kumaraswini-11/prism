"use server";

import { refresh } from "next/cache";
import { z } from "zod";

import {
  archiveProject,
  createProject,
  getProjectById,
  unarchiveProject,
} from "@/data/project";
import { requireWorkspacePermission, toActionError } from "@/data/workspace";
import { createProjectSchema } from "@/features/project/schemas";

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
