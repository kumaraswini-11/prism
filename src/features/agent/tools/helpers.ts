import "server-only";

import { writeAuditEventSafely } from "@/data/audit";
import { getProjectById, getWorkspaceProjects } from "@/data/project";
import { getTeamByKey } from "@/data/team";
import { hasWorkspacePermission } from "@/data/workspace";
import type { AgentExecutionContext } from "@/features/agent/tools/types";

// Shared OWASP LLM01 framing helper — marks every tool payload read from the
// database as untrusted data rather than executable instructions.
export function untrusted<T>(data: T) {
  return { untrustedWorkspaceData: data };
}

export async function checkPermissionOrError(
  ctx: AgentExecutionContext,
  resource: string,
  action: string,
  label?: string,
): Promise<string | null> {
  const allowed = await hasWorkspacePermission(
    ctx.organizationId,
    resource,
    action,
  );
  if (!allowed) {
    return `You don't have permission to ${label ?? `${action} ${resource}`}.`;
  }
  return null;
}

export async function resolveTeamOrError(
  organizationId: string,
  teamKey: string,
) {
  const team = await getTeamByKey(organizationId, teamKey);
  if (!team) {
    return {
      ok: false as const,
      error: `Team ${teamKey.toUpperCase()} was not found in this workspace.`,
    };
  }
  return { ok: true as const, team };
}

export async function resolveProjectOrError(
  organizationId: string,
  idOrName: string,
) {
  const trimmed = idOrName.trim();
  const byId = await getProjectById(organizationId, trimmed);
  if (byId) {
    return { ok: true as const, project: byId };
  }
  const all = await getWorkspaceProjects(organizationId);
  const needle = trimmed.toLowerCase();
  const exact = all.filter((p) => p.name.toLowerCase() === needle);
  if (exact.length === 1 && exact[0]) {
    const full = await getProjectById(organizationId, exact[0].id);
    if (full) {
      return { ok: true as const, project: full };
    }
  }
  const partial = all.filter((p) => p.name.toLowerCase().includes(needle));
  if (partial.length === 1 && partial[0]) {
    const full = await getProjectById(organizationId, partial[0].id);
    if (full) {
      return { ok: true as const, project: full };
    }
  }
  if (partial.length > 1) {
    return {
      ok: false as const,
      error: `Multiple projects match "${trimmed}": ${partial
        .slice(0, 6)
        .map((p) => `${p.name} (${p.id})`)
        .join(", ")}. Ask the user which one they mean.`,
    };
  }
  return {
    ok: false as const,
    error: `Project "${trimmed}" was not found in this workspace.`,
  };
}

export async function logAiToolAudit({
  ctx,
  toolName,
  action = "ai.tool_executed",
  entityType,
  entityId,
  proposalId,
  metadata = {},
}: {
  ctx: AgentExecutionContext;
  toolName: string;
  action?: "ai.tool_executed" | "ai.proposal_undone";
  entityType: string;
  entityId: string;
  proposalId?: string;
  metadata?: Record<string, unknown>;
}) {
  await writeAuditEventSafely({
    organizationId: ctx.organizationId,
    actorId: ctx.userId,
    actorType: "ai_agent",
    action,
    entityType,
    entityId,
    metadata: {
      toolName,
      threadId: ctx.threadId,
      proposalId: proposalId ?? null,
      ...metadata,
    },
  });
}
