"use server";

import { refresh } from "next/cache";
import { z } from "zod";

import { createProject } from "@/data/project";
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
