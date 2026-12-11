"use server";

import { refresh } from "next/cache";

import { createLabel, deleteLabel, updateLabel } from "@/data/label-writes";
import { requireWorkspacePermission, toActionError } from "@/data/workspace";
import { labelSchema } from "@/features/settings/schemas";

export async function saveLabelAction(slug: string, values: unknown) {
  const parsed = labelSchema.safeParse(values);
  if (!parsed.success) return { error: "Check the label name and color." };
  try {
    const action = parsed.data.labelId ? "update" : "create";
    const { workspace, session } = await requireWorkspacePermission(slug, {
      label: [action],
    });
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
    refresh();
    return { ok: true as const };
  } catch (error) {
    return toActionError(error);
  }
}

export async function deleteLabelAction(slug: string, labelId: string) {
  if (!labelId) return { error: "Missing label." };
  try {
    const { workspace, session } = await requireWorkspacePermission(slug, {
      label: ["delete"],
    });
    await deleteLabel({
      organizationId: workspace.id,
      labelId,
      actorId: session.user.id,
    });
    refresh();
    return { ok: true as const };
  } catch (error) {
    return toActionError(error);
  }
}
