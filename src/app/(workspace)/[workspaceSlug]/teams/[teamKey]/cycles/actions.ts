"use server";

import { revalidatePath } from "next/cache";

import {
  activateCycle,
  completeCycle,
  createCycle,
  updateCycle,
} from "@/data/cycle-writes";
import { requireWorkspacePermission, toActionError } from "@/data/workspace";
import { createCycleSchema, updateCycleSchema } from "@/features/cycle/schemas";
import { validationFailure } from "@/lib/action-helpers";
import { idSchema } from "@/lib/validation";

export async function createCycleAction(slug: string, values: unknown) {
  const parsed = createCycleSchema.safeParse(values);
  if (!parsed.success) {
    return validationFailure(parsed.error);
  }
  try {
    const { workspace, session } = await requireWorkspacePermission(slug, {
      cycle: ["create"],
    });
    const result = await createCycle({
      organizationId: workspace.id,
      actorId: session.user.id,
      teamId: parsed.data.teamId,
      name: parsed.data.name || null,
      startsOn: parsed.data.startsOn,
      endsOn: parsed.data.endsOn,
    });
    revalidatePath(`/${workspace.slug}`, "layout");
    return { ok: true as const, id: result.id };
  } catch (error) {
    return toActionError(error);
  }
}

export async function updateCycleAction(slug: string, values: unknown) {
  const parsed = updateCycleSchema.safeParse(values);
  if (!parsed.success) {
    return validationFailure(parsed.error);
  }
  try {
    const { workspace, session } = await requireWorkspacePermission(slug, {
      cycle: ["update"],
    });
    await updateCycle({
      organizationId: workspace.id,
      actorId: session.user.id,
      cycleId: parsed.data.cycleId,
      name: parsed.data.name,
      startsOn: parsed.data.startsOn,
      endsOn: parsed.data.endsOn,
    });
    revalidatePath(`/${workspace.slug}`, "layout");
    return { ok: true as const };
  } catch (error) {
    return toActionError(error);
  }
}

export async function activateCycleAction(slug: string, cycleId: unknown) {
  const parsedId = idSchema.safeParse(cycleId);
  if (!parsedId.success) {
    return { error: "Missing cycle." };
  }
  try {
    const { workspace, session } = await requireWorkspacePermission(slug, {
      cycle: ["update"],
    });
    await activateCycle(workspace.id, parsedId.data, session.user.id);
    revalidatePath(`/${workspace.slug}`, "layout");
    return { ok: true as const };
  } catch (error) {
    return toActionError(error);
  }
}

export async function completeCycleAction(slug: string, cycleId: unknown) {
  const parsedId = idSchema.safeParse(cycleId);
  if (!parsedId.success) {
    return { error: "Missing cycle." };
  }
  try {
    const { workspace, session } = await requireWorkspacePermission(slug, {
      cycle: ["update"],
    });
    const result = await completeCycle(
      workspace.id,
      parsedId.data,
      session.user.id,
    );
    revalidatePath(`/${workspace.slug}`, "layout");
    return { ok: true as const, movedCount: result.movedCount };
  } catch (error) {
    return toActionError(error);
  }
}
