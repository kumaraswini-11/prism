import "server-only";

import { z } from "zod";

import {
  cycleDisplayName,
  getCycleById,
  getTeamCycleProgress,
  getTeamCycles,
} from "@/data/cycle";
import {
  activateCycle,
  completeCycle,
  createCycle,
  updateCycle,
} from "@/data/cycle-writes";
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

export const getCycleProgressToolSchema = z.object({
  teamKey: z.string().trim().min(1).max(12),
});

export const createCycleToolSchema = z.object({
  teamKey: z.string().trim().min(1).max(12),
  name: z.string().trim().max(120).optional(),
  startsOn: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  endsOn: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
});

export const updateCycleToolSchema = z.object({
  cycleId: z.string().trim().min(1).max(120),
  name: z.string().trim().max(120).optional(),
  startsOn: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .optional(),
  endsOn: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .optional(),
});

export const cycleActionToolSchema = z.object({
  cycleId: z.string().trim().min(1).max(120),
});

export async function runGetCycleProgress(
  ctx: AgentExecutionContext,
  args: z.infer<typeof getCycleProgressToolSchema>,
) {
  const resolved = await resolveTeamOrError(ctx.organizationId, args.teamKey);
  if (!resolved.ok) {
    return { data: { found: false, message: resolved.error }, citations: [] };
  }
  const [cyclesRes, progressMap] = await Promise.all([
    getTeamCycles(ctx.organizationId, resolved.team.id, 12),
    getTeamCycleProgress(ctx.organizationId, resolved.team.id),
  ]);
  return {
    data: untrusted({
      team: resolved.team.key,
      cycles: cyclesRes.items.map((c) => {
        const prog = progressMap.get(c.id);
        return {
          id: c.id,
          name: cycleDisplayName(c),
          status: c.status,
          startsOn: c.startsOn,
          endsOn: c.endsOn,
          total: prog?.total ?? 0,
          done: prog?.done ?? 0,
        };
      }),
    }),
    citations: [
      {
        id: `cite-cycles-${resolved.team.key}`,
        label: `${resolved.team.key} cycles`,
        href: `/${ctx.workspaceSlug}/teams/${resolved.team.key}/cycles`,
        kind: "update" as const,
      },
    ],
  };
}

export async function previewCreateCycle(
  ctx: AgentExecutionContext,
  args: z.infer<typeof createCycleToolSchema>,
): Promise<ToolProposalPreview | { error: string }> {
  const denied = await checkPermissionOrError(
    ctx,
    "cycle",
    "create",
    "create cycles",
  );
  if (denied) return { error: denied };
  const resolved = await resolveTeamOrError(ctx.organizationId, args.teamKey);
  if (!resolved.ok) return { error: resolved.error };
  if (args.startsOn >= args.endsOn) {
    return { error: "Cycle end date must be after start date." };
  }
  return {
    title: `Create cycle in ${resolved.team.key}`,
    summary: args.name || `${args.startsOn} to ${args.endsOn}`,
    changes: [
      { field: "Starts", to: args.startsOn },
      { field: "Ends", to: args.endsOn },
    ],
    normalizedArgs: {
      teamId: resolved.team.id,
      teamKey: resolved.team.key,
      name: args.name ?? null,
      startsOn: args.startsOn,
      endsOn: args.endsOn,
    },
  };
}

export async function executeCreateCycle(
  ctx: AgentExecutionContext,
  args: Record<string, unknown>,
  proposalId?: string,
): Promise<ToolExecutionResult> {
  const denied = await checkPermissionOrError(
    ctx,
    "cycle",
    "create",
    "create cycles",
  );
  if (denied) return { ok: false, summary: denied };
  const teamId = String(args.teamId ?? "");
  const teamKey = String(args.teamKey ?? "");
  const created = await createCycle({
    organizationId: ctx.organizationId,
    teamId,
    actorId: ctx.userId,
    name: typeof args.name === "string" ? args.name : null,
    startsOn: String(args.startsOn ?? ""),
    endsOn: String(args.endsOn ?? ""),
  });
  await logAiToolAudit({
    ctx,
    toolName: "create_cycle",
    entityType: "cycle",
    entityId: created.id,
    proposalId,
    metadata: { teamKey },
  });
  return {
    ok: true,
    summary: `Created upcoming cycle in ${teamKey}.`,
    uiActions: [{ type: "refresh" }],
    undoAvailable: false,
  };
}

export async function previewUpdateCycle(
  ctx: AgentExecutionContext,
  args: z.infer<typeof updateCycleToolSchema>,
): Promise<ToolProposalPreview | { error: string }> {
  const denied = await checkPermissionOrError(
    ctx,
    "cycle",
    "update",
    "update cycles",
  );
  if (denied) return { error: denied };
  const existing = await getCycleById(ctx.organizationId, args.cycleId);
  if (!existing) return { error: "Cycle not found in this workspace." };
  if (existing.status !== "upcoming") {
    return { error: "Only upcoming cycles can be edited." };
  }
  const changes: { field: string; from?: string; to: string }[] = [];
  if (args.name !== undefined) {
    changes.push({
      field: "Name",
      from: existing.name ?? `Cycle ${existing.number}`,
      to: args.name,
    });
  }
  if (args.startsOn) {
    changes.push({
      field: "Starts",
      from: existing.startsOn,
      to: args.startsOn,
    });
  }
  if (args.endsOn) {
    changes.push({ field: "Ends", from: existing.endsOn, to: args.endsOn });
  }
  if (changes.length === 0) {
    return { error: "No cycle changes were specified." };
  }
  return {
    title: `Update ${cycleDisplayName(existing)}`,
    summary: "Edit upcoming cycle details",
    changes,
    normalizedArgs: {
      cycleId: existing.id,
      name: args.name,
      startsOn: args.startsOn,
      endsOn: args.endsOn,
    },
  };
}

export async function executeUpdateCycle(
  ctx: AgentExecutionContext,
  args: Record<string, unknown>,
  proposalId?: string,
): Promise<ToolExecutionResult> {
  const denied = await checkPermissionOrError(
    ctx,
    "cycle",
    "update",
    "update cycles",
  );
  if (denied) return { ok: false, summary: denied };
  const cycleId = String(args.cycleId ?? "");
  await updateCycle({
    organizationId: ctx.organizationId,
    cycleId,
    actorId: ctx.userId,
    name: typeof args.name === "string" ? args.name : undefined,
    startsOn: typeof args.startsOn === "string" ? args.startsOn : undefined,
    endsOn: typeof args.endsOn === "string" ? args.endsOn : undefined,
  });
  await logAiToolAudit({
    ctx,
    toolName: "update_cycle",
    entityType: "cycle",
    entityId: cycleId,
    proposalId,
  });
  return {
    ok: true,
    summary: "Updated upcoming cycle.",
    uiActions: [{ type: "refresh" }],
    undoAvailable: false,
  };
}

export async function previewActivateCycle(
  ctx: AgentExecutionContext,
  args: z.infer<typeof cycleActionToolSchema>,
): Promise<ToolProposalPreview | { error: string }> {
  const denied = await checkPermissionOrError(
    ctx,
    "cycle",
    "update",
    "activate cycles",
  );
  if (denied) return { error: denied };
  const existing = await getCycleById(ctx.organizationId, args.cycleId);
  if (!existing) return { error: "Cycle not found in this workspace." };
  if (existing.status !== "upcoming") {
    return { error: "Only upcoming cycles can be activated." };
  }
  return {
    title: `Activate ${cycleDisplayName(existing)}`,
    summary: "Starts this cycle as the team's active commitment.",
    changes: [{ field: "Status", from: "upcoming", to: "active" }],
    normalizedArgs: {
      cycleId: existing.id,
      displayName: cycleDisplayName(existing),
    },
  };
}

export async function executeActivateCycle(
  ctx: AgentExecutionContext,
  args: Record<string, unknown>,
  proposalId?: string,
): Promise<ToolExecutionResult> {
  const denied = await checkPermissionOrError(
    ctx,
    "cycle",
    "update",
    "activate cycles",
  );
  if (denied) return { ok: false, summary: denied };
  const cycleId = String(args.cycleId ?? "");
  const displayName = String(args.displayName ?? "Cycle");
  await activateCycle(ctx.organizationId, cycleId, ctx.userId);
  await logAiToolAudit({
    ctx,
    toolName: "activate_cycle",
    entityType: "cycle",
    entityId: cycleId,
    proposalId,
  });
  return {
    ok: true,
    summary: `Activated ${displayName}.`,
    uiActions: [{ type: "refresh" }],
    undoAvailable: false,
  };
}

export async function previewCompleteCycle(
  ctx: AgentExecutionContext,
  args: z.infer<typeof cycleActionToolSchema>,
): Promise<ToolProposalPreview | { error: string }> {
  const denied = await checkPermissionOrError(
    ctx,
    "cycle",
    "update",
    "complete cycles",
  );
  if (denied) return { error: denied };
  const existing = await getCycleById(ctx.organizationId, args.cycleId);
  if (!existing) return { error: "Cycle not found in this workspace." };
  if (existing.status !== "active") {
    return { error: "Only an active cycle can be completed." };
  }
  return {
    title: `Complete ${cycleDisplayName(existing)}`,
    summary:
      "Closes this cycle and rolls all unfinished issues into the next cycle.",
    changes: [{ field: "Status", from: "active", to: "completed" }],
    normalizedArgs: {
      cycleId: existing.id,
      displayName: cycleDisplayName(existing),
    },
  };
}

export async function executeCompleteCycle(
  ctx: AgentExecutionContext,
  args: Record<string, unknown>,
  proposalId?: string,
): Promise<ToolExecutionResult> {
  const denied = await checkPermissionOrError(
    ctx,
    "cycle",
    "update",
    "complete cycles",
  );
  if (denied) return { ok: false, summary: denied };
  const cycleId = String(args.cycleId ?? "");
  const displayName = String(args.displayName ?? "Cycle");
  const result = await completeCycle(ctx.organizationId, cycleId, ctx.userId);
  await logAiToolAudit({
    ctx,
    toolName: "complete_cycle",
    entityType: "cycle",
    entityId: cycleId,
    proposalId,
    metadata: { movedCount: result.movedCount },
  });
  return {
    ok: true,
    summary: `Completed ${displayName} and rolled over ${result.movedCount} unfinished issue(s).`,
    uiActions: [{ type: "refresh" }],
    undoAvailable: false,
  };
}
