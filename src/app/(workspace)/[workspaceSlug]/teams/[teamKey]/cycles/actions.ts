"use server";

import {
  activateCycle,
  completeCycle,
  createCycle,
  updateCycle,
} from "@/data/cycle-writes";
import { runWorkspaceAction } from "@/data/workspace";
import { createCycleSchema, updateCycleSchema } from "@/features/cycle/schemas";
import { actionError, validationFailure } from "@/lib/action-helpers";
import { idSchema } from "@/lib/validation";

export async function createCycleAction(slug: string, values: unknown) {
  const parsed = createCycleSchema.safeParse(values);
  if (!parsed.success) {
    return validationFailure(parsed.error);
  }
  return runWorkspaceAction(
    slug,
    { cycle: ["create"] },
    async ({ workspace, session }) => {
      const result = await createCycle({
        organizationId: workspace.id,
        actorId: session.user.id,
        teamId: parsed.data.teamId,
        name: parsed.data.name || null,
        startsOn: parsed.data.startsOn,
        endsOn: parsed.data.endsOn,
      });
      return { ok: true as const, id: result.id };
    },
  );
}

export async function updateCycleAction(slug: string, values: unknown) {
  const parsed = updateCycleSchema.safeParse(values);
  if (!parsed.success) {
    return validationFailure(parsed.error);
  }
  return runWorkspaceAction(
    slug,
    { cycle: ["update"] },
    async ({ workspace, session }) => {
      await updateCycle({
        organizationId: workspace.id,
        actorId: session.user.id,
        cycleId: parsed.data.cycleId,
        name: parsed.data.name,
        startsOn: parsed.data.startsOn,
        endsOn: parsed.data.endsOn,
      });
      return { ok: true as const };
    },
  );
}

export async function activateCycleAction(slug: string, cycleId: unknown) {
  const parsedId = idSchema.safeParse(cycleId);
  if (!parsedId.success) {
    return actionError("validation", "Missing cycle.");
  }
  return runWorkspaceAction(
    slug,
    { cycle: ["update"] },
    async ({ workspace, session }) => {
      await activateCycle(workspace.id, parsedId.data, session.user.id);
      return { ok: true as const };
    },
  );
}

export async function completeCycleAction(slug: string, cycleId: unknown) {
  const parsedId = idSchema.safeParse(cycleId);
  if (!parsedId.success) {
    return actionError("validation", "Missing cycle.");
  }
  return runWorkspaceAction(
    slug,
    { cycle: ["update"] },
    async ({ workspace, session }) => {
      const result = await completeCycle(
        workspace.id,
        parsedId.data,
        session.user.id,
      );
      return { ok: true as const, movedCount: result.movedCount };
    },
  );
}
