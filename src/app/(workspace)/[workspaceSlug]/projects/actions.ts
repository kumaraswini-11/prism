"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";

import {
  archiveProject,
  createProject,
  createProjectUpdate,
  deleteProject,
  deleteProjectUpdate,
  unarchiveProject,
  updateProject,
} from "@/data/project-writes";
import { requireWorkspacePermission, toActionError } from "@/data/workspace";
import {
  createProjectSchema,
  entityColorSchema,
  entityIconSchema,
  projectDateSchema,
  projectDescriptionSchema,
  projectNameSchema,
} from "@/features/project/schemas";
import { validationFailure } from "@/lib/action-helpers";
import { PROJECT_STATUS_VALUES } from "@/lib/project-status";
import { idSchema } from "@/lib/validation";

// Thin by architecture rule: validate, authorize, delegate, revalidate. All
// logic — including the atomic audit event — lives in the DAL.
export async function createProjectAction(slug: string, values: unknown) {
  const parsed = createProjectSchema.safeParse(values);
  if (!parsed.success) {
    return validationFailure(parsed.error);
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
    revalidatePath(`/${workspace.slug}`, "layout");
    return { ok: true as const, id: result.id };
  } catch (error) {
    return toActionError(error);
  }
}

// Archive is update-grade, not delete-grade: the project drops out of every
// list and picker, its issues keep their project link, and the direct URL
// still resolves. The audit write is atomic with the mutation in the DAL.
export async function archiveProjectAction(slug: string, projectId: unknown) {
  const parsedId = idSchema.safeParse(projectId);
  if (!parsedId.success) {
    return { error: "Invalid project." };
  }
  try {
    const { workspace, session } = await requireWorkspacePermission(slug, {
      project: ["update"],
    });
    await archiveProject({
      organizationId: workspace.id,
      projectId: parsedId.data,
      actorId: session.user.id,
    });
    revalidatePath(`/${workspace.slug}`, "layout");
    return { ok: true as const };
  } catch (error) {
    return toActionError(error);
  }
}

// Restore is the same permission grade as archive — reversible actions
// must not be gated harder than the action they reverse.
export async function unarchiveProjectAction(slug: string, projectId: unknown) {
  const parsedId = idSchema.safeParse(projectId);
  if (!parsedId.success) {
    return { error: "Invalid project." };
  }
  try {
    const { workspace, session } = await requireWorkspacePermission(slug, {
      project: ["update"],
    });
    await unarchiveProject({
      organizationId: workspace.id,
      projectId: parsedId.data,
      actorId: session.user.id,
    });
    revalidatePath(`/${workspace.slug}`, "layout");
    return { ok: true as const };
  } catch (error) {
    return toActionError(error);
  }
}

const updateProjectSchema = z.object({
  projectId: idSchema,
  name: projectNameSchema.optional(),
  description: projectDescriptionSchema.nullish(),
  icon: entityIconSchema,
  color: entityColorSchema,
  status: z.enum(PROJECT_STATUS_VALUES).optional(),
  leadId: idSchema.nullish(),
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
    revalidatePath(`/${workspace.slug}`, "layout");
    return { ok: true as const };
  } catch (error) {
    return toActionError(error);
  }
}

export async function deleteProjectAction(slug: string, projectId: unknown) {
  const parsedId = idSchema.safeParse(projectId);
  if (!parsedId.success) {
    return { error: "Invalid project." };
  }
  try {
    const { workspace, session } = await requireWorkspacePermission(slug, {
      project: ["delete"],
    });
    await deleteProject({
      organizationId: workspace.id,
      projectId: parsedId.data,
      actorId: session.user.id,
    });
    revalidatePath(`/${workspace.slug}`, "layout");
    return { ok: true as const };
  } catch (error) {
    return toActionError(error);
  }
}

const createUpdateSchema = z.object({
  projectId: idSchema,
  health: z.enum(["on_track", "at_risk", "off_track"]),
  body: z.string().trim().min(1).max(10000),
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
    revalidatePath(`/${workspace.slug}`, "layout");
    return { ok: true as const };
  } catch (error) {
    return toActionError(error);
  }
}

export async function deleteProjectUpdateAction(
  slug: string,
  projectUpdateId: unknown,
) {
  const parsedId = idSchema.safeParse(projectUpdateId);
  if (!parsedId.success) {
    return { error: "Invalid update." };
  }
  try {
    const { workspace, session } = await requireWorkspacePermission(slug, {
      project: ["update"],
    });
    await deleteProjectUpdate({
      organizationId: workspace.id,
      projectUpdateId: parsedId.data,
      actorId: session.user.id,
    });
    revalidatePath(`/${workspace.slug}`, "layout");
    return { ok: true as const };
  } catch (error) {
    return toActionError(error);
  }
}
