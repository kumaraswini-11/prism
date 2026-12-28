"use server";

import {
  archiveProject,
  createProject,
  createProjectUpdate,
  deleteProject,
  deleteProjectUpdate,
  unarchiveProject,
  updateProject,
} from "@/data/project-writes";
import { runWorkspaceAction } from "@/data/workspace";
import {
  createProjectSchema,
  createProjectUpdateSchema,
  updateProjectSchema,
} from "@/features/project/schemas";
import { actionError, validationFailure } from "@/lib/action-helpers";
import { idSchema } from "@/lib/validation";

// Thin by architecture rule: validate, delegate through runWorkspaceAction,
// return structured ActionResult. All invariants and atomic audit events live
// in the DAL.
export async function createProjectAction(slug: string, values: unknown) {
  const parsed = createProjectSchema.safeParse(values);
  if (!parsed.success) {
    return validationFailure(parsed.error);
  }
  return runWorkspaceAction(
    slug,
    { project: ["create"] },
    async ({ workspace, session }) => {
      const result = await createProject({
        organizationId: workspace.id,
        actorId: session.user.id,
        name: parsed.data.name,
        description: parsed.data.description || null,
        icon: parsed.data.icon ?? null,
        color: parsed.data.color ?? null,
        targetDate: parsed.data.targetDate || null,
      });
      return { ok: true as const, id: result.id };
    },
  );
}

// Archive is update-grade, not delete-grade: the project drops out of every
// list and picker, its issues keep their project link, and the direct URL
// still resolves. The audit write is atomic with the mutation in the DAL.
export async function archiveProjectAction(slug: string, projectId: unknown) {
  const parsedId = idSchema.safeParse(projectId);
  if (!parsedId.success) {
    return actionError("validation", "Invalid project.");
  }
  return runWorkspaceAction(
    slug,
    { project: ["update"] },
    async ({ workspace, session }) => {
      await archiveProject({
        organizationId: workspace.id,
        projectId: parsedId.data,
        actorId: session.user.id,
      });
      return { ok: true as const };
    },
  );
}

// Restore is the same permission grade as archive — reversible actions
// must not be gated harder than the action they reverse.
export async function unarchiveProjectAction(slug: string, projectId: unknown) {
  const parsedId = idSchema.safeParse(projectId);
  if (!parsedId.success) {
    return actionError("validation", "Invalid project.");
  }
  return runWorkspaceAction(
    slug,
    { project: ["update"] },
    async ({ workspace, session }) => {
      await unarchiveProject({
        organizationId: workspace.id,
        projectId: parsedId.data,
        actorId: session.user.id,
      });
      return { ok: true as const };
    },
  );
}

export async function updateProjectAction(slug: string, values: unknown) {
  const parsed = updateProjectSchema.safeParse(values);
  if (!parsed.success) {
    return validationFailure(parsed.error);
  }
  return runWorkspaceAction(
    slug,
    { project: ["update"] },
    async ({ workspace, session }) => {
      const { projectId, ...fields } = parsed.data;
      await updateProject({
        organizationId: workspace.id,
        projectId,
        actorId: session.user.id,
        ...fields,
      });
      return { ok: true as const };
    },
  );
}

export async function deleteProjectAction(slug: string, projectId: unknown) {
  const parsedId = idSchema.safeParse(projectId);
  if (!parsedId.success) {
    return actionError("validation", "Invalid project.");
  }
  return runWorkspaceAction(
    slug,
    { project: ["delete"] },
    async ({ workspace, session }) => {
      await deleteProject({
        organizationId: workspace.id,
        projectId: parsedId.data,
        actorId: session.user.id,
      });
      return { ok: true as const };
    },
  );
}

export async function createProjectUpdateAction(slug: string, values: unknown) {
  const parsed = createProjectUpdateSchema.safeParse(values);
  if (!parsed.success) {
    return validationFailure(
      parsed.error,
      "An update needs a health marker and something to say.",
    );
  }
  return runWorkspaceAction(
    slug,
    { project: ["update"] },
    async ({ workspace, session }) => {
      await createProjectUpdate({
        organizationId: workspace.id,
        projectId: parsed.data.projectId,
        actorId: session.user.id,
        health: parsed.data.health,
        body: parsed.data.body,
      });
      return { ok: true as const };
    },
  );
}

export async function deleteProjectUpdateAction(
  slug: string,
  projectUpdateId: unknown,
) {
  const parsedId = idSchema.safeParse(projectUpdateId);
  if (!parsedId.success) {
    return actionError("validation", "Invalid update.");
  }
  return runWorkspaceAction(
    slug,
    { project: ["update"] },
    async ({ workspace, session }) => {
      await deleteProjectUpdate({
        organizationId: workspace.id,
        projectUpdateId: parsedId.data,
        actorId: session.user.id,
      });
      return { ok: true as const };
    },
  );
}
