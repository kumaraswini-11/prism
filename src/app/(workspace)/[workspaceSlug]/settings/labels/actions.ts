"use server";

import { createLabel, deleteLabel, updateLabel } from "@/data/label-writes";
import { runWorkspaceAction } from "@/data/workspace";
import { labelSchema } from "@/features/label/schemas";
import { actionError, validationFailure } from "@/lib/action-helpers";
import { idSchema } from "@/lib/validation";

export async function saveLabelAction(slug: string, values: unknown) {
  const parsed = labelSchema.safeParse(values);
  if (!parsed.success) {
    return validationFailure(parsed.error, "Check the label name and color.");
  }
  const action = parsed.data.labelId ? "update" : "create";
  return runWorkspaceAction(
    slug,
    { label: [action] },
    async ({ workspace, session }) => {
      if (parsed.data.labelId) {
        await updateLabel({
          organizationId: workspace.id,
          labelId: parsed.data.labelId,
          actorId: session.user.id,
          name: parsed.data.name,
          color: parsed.data.color,
        });
      } else {
        await createLabel({
          organizationId: workspace.id,
          teamId: parsed.data.teamId,
          actorId: session.user.id,
          name: parsed.data.name,
          color: parsed.data.color,
        });
      }
      return { ok: true as const };
    },
  );
}

export async function deleteLabelAction(slug: string, labelId: unknown) {
  const parsedId = idSchema.safeParse(labelId);
  if (!parsedId.success) {
    return actionError("validation", "Missing label.");
  }
  return runWorkspaceAction(
    slug,
    { label: ["delete"] },
    async ({ workspace, session }) => {
      await deleteLabel({
        organizationId: workspace.id,
        labelId: parsedId.data,
        actorId: session.user.id,
      });
      return { ok: true as const };
    },
  );
}
