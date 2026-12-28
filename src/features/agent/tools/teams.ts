import "server-only";

import { z } from "zod";

import {
  setTeamArchived,
  updateTeamCycleCadence,
  updateTeamKey,
} from "@/data/team-writes";
import {
  checkPermissionOrError,
  logAiToolAudit,
  resolveTeamOrError,
} from "@/features/agent/tools/helpers";
import type {
  AgentExecutionContext,
  ToolExecutionResult,
  ToolProposalPreview,
} from "@/features/agent/tools/types";
import { TEAM_CADENCE_WEEKS } from "@/lib/team-settings";

export const updateTeamKeyToolSchema = z.object({
  teamKey: z.string().trim().min(1).max(12),
  newKey: z.string().trim().min(1).max(7),
});

export const updateTeamCadenceToolSchema = z.object({
  teamKey: z.string().trim().min(1).max(12),
  cadenceWeeks: z
    .number()
    .int()
    .refine(
      (n) => (TEAM_CADENCE_WEEKS as readonly number[]).includes(n),
      "Must be 1, 2, 3, or 4 weeks",
    )
    .nullable(),
});

export const setTeamArchivedToolSchema = z.object({
  teamKey: z.string().trim().min(1).max(12),
  archived: z.boolean(),
});

export async function previewUpdateTeamKey(
  ctx: AgentExecutionContext,
  args: z.infer<typeof updateTeamKeyToolSchema>,
): Promise<ToolProposalPreview | { error: string }> {
  const denied = await checkPermissionOrError(
    ctx,
    "team",
    "update",
    "update team keys",
  );
  if (denied) return { error: denied };
  const resolved = await resolveTeamOrError(ctx.organizationId, args.teamKey);
  if (!resolved.ok) return { error: resolved.error };
  const nextKey = args.newKey.toUpperCase();
  if (nextKey === resolved.team.key) {
    return { error: `Team ${resolved.team.name} already uses key ${nextKey}.` };
  }
  return {
    title: `Rename team key ${resolved.team.key} → ${nextKey}`,
    summary: `All issue keys for ${resolved.team.name} will display with prefix ${nextKey}-.`,
    changes: [{ field: "Key", from: resolved.team.key, to: nextKey }],
    normalizedArgs: {
      teamId: resolved.team.id,
      teamName: resolved.team.name,
      previousKey: resolved.team.key,
      newKey: nextKey,
    },
  };
}

export async function executeUpdateTeamKey(
  ctx: AgentExecutionContext,
  args: Record<string, unknown>,
  proposalId?: string,
  options?: { isUndo?: boolean },
): Promise<ToolExecutionResult> {
  const denied = await checkPermissionOrError(
    ctx,
    "team",
    "update",
    "update team keys",
  );
  if (denied) return { ok: false, summary: denied };
  const teamId = String(args.teamId ?? "");
  const previousKey = String(args.previousKey ?? "");
  const newKey = String(args.newKey ?? "");
  await updateTeamKey({
    organizationId: ctx.organizationId,
    teamId,
    actorId: ctx.userId,
    key: newKey,
  });
  await logAiToolAudit({
    ctx,
    toolName: "update_team_key",
    action: options?.isUndo ? "ai.proposal_undone" : "ai.tool_executed",
    entityType: "team",
    entityId: teamId,
    proposalId,
    metadata: { from: previousKey, to: newKey },
  });
  return {
    ok: true,
    summary: options?.isUndo
      ? `Reverted team key back to ${newKey}.`
      : `Updated team key from ${previousKey} to ${newKey}.`,
    previousState: { teamId, previousKey: newKey, newKey: previousKey },
    uiActions: [{ type: "refresh" }],
    undoAvailable: !options?.isUndo,
  };
}

export async function previewUpdateTeamCadence(
  ctx: AgentExecutionContext,
  args: z.infer<typeof updateTeamCadenceToolSchema>,
): Promise<ToolProposalPreview | { error: string }> {
  const denied = await checkPermissionOrError(
    ctx,
    "team",
    "update",
    "configure team settings",
  );
  if (denied) return { error: denied };
  const resolved = await resolveTeamOrError(ctx.organizationId, args.teamKey);
  if (!resolved.ok) return { error: resolved.error };
  return {
    title: `Update cycle cadence for ${resolved.team.key}`,
    summary: resolved.team.name,
    changes: [
      {
        field: "Cadence",
        to: args.cadenceWeeks ? `${args.cadenceWeeks} week(s)` : "Manual",
      },
    ],
    normalizedArgs: {
      teamId: resolved.team.id,
      teamKey: resolved.team.key,
      cadenceWeeks: args.cadenceWeeks,
    },
  };
}

export async function executeUpdateTeamCadence(
  ctx: AgentExecutionContext,
  args: Record<string, unknown>,
  proposalId?: string,
): Promise<ToolExecutionResult> {
  const denied = await checkPermissionOrError(
    ctx,
    "team",
    "update",
    "configure team settings",
  );
  if (denied) return { ok: false, summary: denied };
  const teamId = String(args.teamId ?? "");
  const teamKey = String(args.teamKey ?? "");
  const cadenceWeeks =
    typeof args.cadenceWeeks === "number" ? args.cadenceWeeks : null;
  await updateTeamCycleCadence({
    organizationId: ctx.organizationId,
    teamId,
    actorId: ctx.userId,
    cadenceWeeks,
  });
  await logAiToolAudit({
    ctx,
    toolName: "update_team_cycle_cadence",
    entityType: "team",
    entityId: teamId,
    proposalId,
    metadata: { teamKey, cadenceWeeks },
  });
  return {
    ok: true,
    summary: `Updated cycle cadence for ${teamKey} to ${cadenceWeeks ? `${cadenceWeeks} week(s)` : "manual"}.`,
    uiActions: [{ type: "refresh" }],
    undoAvailable: false,
  };
}

export async function previewSetTeamArchived(
  ctx: AgentExecutionContext,
  args: z.infer<typeof setTeamArchivedToolSchema>,
): Promise<ToolProposalPreview | { error: string }> {
  const denied = await checkPermissionOrError(
    ctx,
    "team",
    "update",
    "archive or restore teams",
  );
  if (denied) return { error: denied };
  const resolved = await resolveTeamOrError(ctx.organizationId, args.teamKey);
  if (!resolved.ok) return { error: resolved.error };
  return {
    title: `${args.archived ? "Archive" : "Restore"} team ${resolved.team.key}`,
    summary: resolved.team.name,
    changes: [
      {
        field: "Status",
        from: args.archived ? "Active" : "Archived",
        to: args.archived ? "Archived" : "Active",
      },
    ],
    normalizedArgs: {
      teamId: resolved.team.id,
      teamKey: resolved.team.key,
      archived: args.archived,
    },
  };
}

export async function executeSetTeamArchived(
  ctx: AgentExecutionContext,
  args: Record<string, unknown>,
  proposalId?: string,
  options?: { isUndo?: boolean },
): Promise<ToolExecutionResult> {
  const denied = await checkPermissionOrError(
    ctx,
    "team",
    "update",
    "archive or restore teams",
  );
  if (denied) return { ok: false, summary: denied };
  const teamId = String(args.teamId ?? "");
  const teamKey = String(args.teamKey ?? "");
  const archived = Boolean(args.archived);
  await setTeamArchived({
    organizationId: ctx.organizationId,
    teamId,
    actorId: ctx.userId,
    archived,
  });
  await logAiToolAudit({
    ctx,
    toolName: "set_team_archived",
    action: options?.isUndo ? "ai.proposal_undone" : "ai.tool_executed",
    entityType: "team",
    entityId: teamId,
    proposalId,
    metadata: { teamKey, archived },
  });
  return {
    ok: true,
    summary: options?.isUndo
      ? `Reverted team ${teamKey} to ${archived ? "archived" : "active"}.`
      : `${archived ? "Archived" : "Restored"} team ${teamKey}.`,
    previousState: { teamId, teamKey, archived: !archived },
    uiActions: [{ type: "refresh" }],
    undoAvailable: !options?.isUndo,
  };
}
