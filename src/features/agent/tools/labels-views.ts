import "server-only";

import { z } from "zod";

import { getWorkspaceLabels } from "@/data/label";
import { createLabel, deleteLabel, updateLabel } from "@/data/label-writes";
import {
  createSavedView,
  deleteSavedView,
  getTeamViews,
} from "@/data/saved-view";
import {
  checkPermissionOrError,
  logAiToolAudit,
  resolveTeamOrError,
  untrusted,
} from "@/features/agent/tools/helpers";
import type {
  AgentExecutionContext,
  ToolExecutionResult,
  ToolProposalPreview,
} from "@/features/agent/tools/types";

export const listSavedViewsToolSchema = z.object({
  teamKey: z.string().trim().min(1).max(12),
});

export const createLabelToolSchema = z.object({
  name: z.string().trim().min(1).max(60),
  color: z.string().trim().min(1).max(32),
  teamKey: z.string().trim().min(1).max(12).optional(),
});

export const updateLabelToolSchema = z.object({
  labelId: z.string().trim().min(1).max(120),
  name: z.string().trim().min(1).max(60),
  color: z.string().trim().min(1).max(32),
});

export const deleteLabelToolSchema = z.object({
  labelId: z.string().trim().min(1).max(120),
});

export const saveViewToolSchema = z.object({
  teamKey: z.string().trim().min(1).max(12),
  name: z.string().trim().min(1).max(80),
  query: z.string().trim().min(1).max(500),
});

export const deleteViewToolSchema = z.object({
  viewId: z.string().trim().min(1).max(120),
});

export async function runListLabels(ctx: AgentExecutionContext) {
  const labels = await getWorkspaceLabels(ctx.organizationId);
  return {
    data: untrusted(
      labels.map((l) => ({
        id: l.id,
        name: l.name,
        color: l.color,
        scope: l.teamId ? "team" : "workspace",
      })),
    ),
  };
}

export async function runListSavedViews(
  ctx: AgentExecutionContext,
  args: z.infer<typeof listSavedViewsToolSchema>,
) {
  const resolved = await resolveTeamOrError(ctx.organizationId, args.teamKey);
  if (!resolved.ok) {
    return { data: { found: false, message: resolved.error } };
  }
  const views = await getTeamViews(ctx.organizationId, resolved.team.id);
  return {
    data: untrusted({
      team: resolved.team.key,
      views: views.map((v) => ({ id: v.id, name: v.name, query: v.query })),
    }),
  };
}

export async function previewCreateLabel(
  ctx: AgentExecutionContext,
  args: z.infer<typeof createLabelToolSchema>,
): Promise<ToolProposalPreview | { error: string }> {
  const denied = await checkPermissionOrError(
    ctx,
    "label",
    "create",
    "create labels",
  );
  if (denied) return { error: denied };
  let teamId: string | null = null;
  let scopeLabel = "Workspace";
  if (args.teamKey) {
    const resolved = await resolveTeamOrError(ctx.organizationId, args.teamKey);
    if (!resolved.ok) return { error: resolved.error };
    teamId = resolved.team.id;
    scopeLabel = resolved.team.key;
  }
  return {
    title: `Create label "${args.name}"`,
    summary: `Scope: ${scopeLabel}`,
    changes: [
      { field: "Name", to: args.name },
      { field: "Color", to: args.color },
    ],
    normalizedArgs: { name: args.name, color: args.color, teamId },
  };
}

export async function executeCreateLabel(
  ctx: AgentExecutionContext,
  args: Record<string, unknown>,
  proposalId?: string,
): Promise<ToolExecutionResult> {
  const denied = await checkPermissionOrError(
    ctx,
    "label",
    "create",
    "create labels",
  );
  if (denied) return { ok: false, summary: denied };
  const name = String(args.name ?? "");
  const created = await createLabel({
    organizationId: ctx.organizationId,
    teamId: typeof args.teamId === "string" ? args.teamId : null,
    actorId: ctx.userId,
    name,
    color: String(args.color ?? ""),
  });
  await logAiToolAudit({
    ctx,
    toolName: "create_label",
    entityType: "label",
    entityId: created.id,
    proposalId,
    metadata: { name },
  });
  return {
    ok: true,
    summary: `Created label "${name}".`,
    uiActions: [{ type: "refresh" }],
    undoAvailable: false,
  };
}

export async function previewUpdateLabel(
  ctx: AgentExecutionContext,
  args: z.infer<typeof updateLabelToolSchema>,
): Promise<ToolProposalPreview | { error: string }> {
  const denied = await checkPermissionOrError(
    ctx,
    "label",
    "update",
    "update labels",
  );
  if (denied) return { error: denied };
  const labels = await getWorkspaceLabels(ctx.organizationId);
  const existing = labels.find((l) => l.id === args.labelId);
  if (!existing) return { error: "Label not found in this workspace." };
  return {
    title: `Update label "${existing.name}"`,
    summary: "Update label name and color",
    changes: [
      { field: "Name", from: existing.name, to: args.name },
      { field: "Color", from: existing.color, to: args.color },
    ],
    normalizedArgs: {
      labelId: existing.id,
      name: args.name,
      color: args.color,
    },
  };
}

export async function executeUpdateLabel(
  ctx: AgentExecutionContext,
  args: Record<string, unknown>,
  proposalId?: string,
): Promise<ToolExecutionResult> {
  const denied = await checkPermissionOrError(
    ctx,
    "label",
    "update",
    "update labels",
  );
  if (denied) return { ok: false, summary: denied };
  const labelId = String(args.labelId ?? "");
  const name = String(args.name ?? "");
  await updateLabel({
    organizationId: ctx.organizationId,
    labelId,
    actorId: ctx.userId,
    name,
    color: String(args.color ?? ""),
  });
  await logAiToolAudit({
    ctx,
    toolName: "update_label",
    entityType: "label",
    entityId: labelId,
    proposalId,
    metadata: { name },
  });
  return {
    ok: true,
    summary: `Updated label "${name}".`,
    uiActions: [{ type: "refresh" }],
    undoAvailable: false,
  };
}

export async function previewDeleteLabel(
  ctx: AgentExecutionContext,
  args: z.infer<typeof deleteLabelToolSchema>,
): Promise<ToolProposalPreview | { error: string }> {
  const denied = await checkPermissionOrError(
    ctx,
    "label",
    "delete",
    "delete labels",
  );
  if (denied) return { error: denied };
  const labels = await getWorkspaceLabels(ctx.organizationId);
  const existing = labels.find((l) => l.id === args.labelId);
  if (!existing) return { error: "Label not found in this workspace." };
  return {
    title: `Delete label "${existing.name}"`,
    summary: "Removes this label from all issues permanently.",
    changes: [{ field: "Action", to: "Permanent delete" }],
    normalizedArgs: { labelId: existing.id, name: existing.name },
  };
}

export async function executeDeleteLabel(
  ctx: AgentExecutionContext,
  args: Record<string, unknown>,
  proposalId?: string,
): Promise<ToolExecutionResult> {
  const denied = await checkPermissionOrError(
    ctx,
    "label",
    "delete",
    "delete labels",
  );
  if (denied) return { ok: false, summary: denied };
  const labelId = String(args.labelId ?? "");
  const name = String(args.name ?? "");
  await deleteLabel({
    organizationId: ctx.organizationId,
    labelId,
    actorId: ctx.userId,
  });
  await logAiToolAudit({
    ctx,
    toolName: "delete_label",
    entityType: "label",
    entityId: labelId,
    proposalId,
    metadata: { name },
  });
  return {
    ok: true,
    summary: `Deleted label "${name}".`,
    uiActions: [{ type: "refresh" }],
    undoAvailable: false,
  };
}

export async function previewSaveView(
  ctx: AgentExecutionContext,
  args: z.infer<typeof saveViewToolSchema>,
): Promise<ToolProposalPreview | { error: string }> {
  const denied = await checkPermissionOrError(
    ctx,
    "savedView",
    "create",
    "save views",
  );
  if (denied) return { error: denied };
  const resolved = await resolveTeamOrError(ctx.organizationId, args.teamKey);
  if (!resolved.ok) return { error: resolved.error };
  return {
    title: `Save view "${args.name}"`,
    summary: `Team ${resolved.team.key} filter bookmark`,
    changes: [{ field: "Filter query", to: args.query }],
    normalizedArgs: {
      teamId: resolved.team.id,
      teamKey: resolved.team.key,
      name: args.name,
      query: args.query,
    },
  };
}

export async function executeSaveView(
  ctx: AgentExecutionContext,
  args: Record<string, unknown>,
  proposalId?: string,
): Promise<ToolExecutionResult> {
  const denied = await checkPermissionOrError(
    ctx,
    "savedView",
    "create",
    "save views",
  );
  if (denied) return { ok: false, summary: denied };
  const name = String(args.name ?? "");
  const created = await createSavedView({
    organizationId: ctx.organizationId,
    teamId: String(args.teamId ?? ""),
    actorId: ctx.userId,
    name,
    query: String(args.query ?? ""),
  });
  await logAiToolAudit({
    ctx,
    toolName: "save_view",
    entityType: "saved_view",
    entityId: created.id,
    proposalId,
    metadata: { name },
  });
  return {
    ok: true,
    summary: `Saved view "${name}".`,
    uiActions: [{ type: "refresh" }],
    undoAvailable: false,
  };
}

export async function previewDeleteView(
  ctx: AgentExecutionContext,
  args: z.infer<typeof deleteViewToolSchema>,
): Promise<ToolProposalPreview | { error: string }> {
  const denied = await checkPermissionOrError(
    ctx,
    "savedView",
    "delete",
    "delete saved views",
  );
  if (denied) return { error: denied };
  return {
    title: "Delete saved view",
    summary: `View ID: ${args.viewId}. This cannot be undone.`,
    changes: [{ field: "Action", to: "Permanent delete" }],
    normalizedArgs: { viewId: args.viewId },
  };
}

export async function executeDeleteView(
  ctx: AgentExecutionContext,
  args: Record<string, unknown>,
  proposalId?: string,
): Promise<ToolExecutionResult> {
  const denied = await checkPermissionOrError(
    ctx,
    "savedView",
    "delete",
    "delete saved views",
  );
  if (denied) return { ok: false, summary: denied };
  const viewId = String(args.viewId ?? "");
  await deleteSavedView({
    organizationId: ctx.organizationId,
    actorId: ctx.userId,
    viewId,
  });
  await logAiToolAudit({
    ctx,
    toolName: "delete_view",
    entityType: "saved_view",
    entityId: viewId,
    proposalId,
  });
  return {
    ok: true,
    summary: "Deleted saved view.",
    uiActions: [{ type: "refresh" }],
    undoAvailable: false,
  };
}
