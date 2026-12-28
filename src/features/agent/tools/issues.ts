import "server-only";

import { z } from "zod";

import { writeAuditEventSafely } from "@/data/audit";
import {
  getAssignedIssues,
  getIssueByIdentifier,
  getTeamIssues,
  searchIssues,
} from "@/data/issue";
import { createIssue, deleteIssue, updateIssue } from "@/data/issue-writes";
import { getTeamByKey, getWorkspaceTeams } from "@/data/team";
import { getTeamWorkflowStates } from "@/data/workflow";
import { hasWorkspacePermission } from "@/data/workspace";
import type {
  AgentExecutionContext,
  ToolExecutionResult,
  ToolProposalPreview,
} from "@/features/agent/tools/types";
import { PRIORITY_LABELS } from "@/lib/priority";

function untrusted<T>(data: T) {
  return { untrustedWorkspaceData: data };
}

function issueHref(workspaceSlug: string, identifier: string) {
  return `/${workspaceSlug}/issues/${identifier}`;
}

export const searchIssuesSchema = z.object({
  query: z.string().trim().min(1).max(120),
  limit: z.number().int().min(1).max(15).default(8),
});

export const getIssueSchema = z.object({
  identifier: z
    .string()
    .trim()
    .min(3)
    .max(30)
    .describe("Human issue key like ENG-18"),
});

export const listTeamIssuesSchema = z.object({
  teamKey: z.string().trim().min(1).max(12),
  limit: z.number().int().min(1).max(25).default(15),
});

export const listMyAssignedSchema = z.object({
  limit: z.number().int().min(1).max(25).default(15),
});

export const createIssueToolSchema = z.object({
  teamKey: z.string().trim().min(1).max(12),
  title: z.string().trim().min(1).max(200),
  description: z.string().max(4000).optional(),
  priority: z
    .number()
    .int()
    .min(0)
    .max(4)
    .optional()
    .describe("0=None, 1=Urgent, 2=High, 3=Medium, 4=Low"),
  stateName: z.string().trim().max(60).optional(),
});

export const updateIssueToolSchema = z.object({
  identifier: z.string().trim().min(3).max(30),
  title: z.string().trim().min(1).max(200).optional(),
  description: z.string().max(4000).optional(),
  stateName: z.string().trim().max(60).optional(),
  priority: z.number().int().min(0).max(4).optional(),
});

export const deleteIssueToolSchema = z.object({
  identifier: z.string().trim().min(3).max(30),
});

export async function runSearchIssues(
  ctx: AgentExecutionContext,
  args: z.infer<typeof searchIssuesSchema>,
) {
  const rows = await searchIssues(ctx.organizationId, args.query, args.limit);
  const items = rows.map((row) => ({
    key: `${row.teamKey}-${row.number}`,
    title: row.title,
    state: row.stateName,
    priority: PRIORITY_LABELS[row.priority] ?? "No priority",
    assignee: row.assigneeName,
  }));
  return {
    data: untrusted(items),
    citations: items.slice(0, 5).map((item) => ({
      id: `cite-${item.key}`,
      label: item.key,
      href: issueHref(ctx.workspaceSlug, item.key),
      kind: "issue" as const,
    })),
  };
}

export async function runGetIssue(
  ctx: AgentExecutionContext,
  args: z.infer<typeof getIssueSchema>,
) {
  const found = await getIssueByIdentifier(ctx.organizationId, args.identifier);
  if (!found) {
    return {
      data: { found: false, message: `Issue ${args.identifier} not found.` },
      citations: [],
    };
  }
  const key = `${found.key}-${found.number}`;
  return {
    data: untrusted({
      found: true,
      key,
      title: found.title,
      description: found.description,
      state: found.stateName,
      stateCategory: found.stateCategory,
      priority: PRIORITY_LABELS[found.priority] ?? "No priority",
      assignee: found.assigneeName,
      dueDate: found.dueDate,
      labels: found.labels.map((l) => l.name),
    }),
    citations: [
      {
        id: `cite-${key}`,
        label: key,
        href: issueHref(ctx.workspaceSlug, key),
        kind: "issue" as const,
      },
    ],
  };
}

export async function runListTeamIssues(
  ctx: AgentExecutionContext,
  args: z.infer<typeof listTeamIssuesSchema>,
) {
  const teamRow = await getTeamByKey(ctx.organizationId, args.teamKey);
  if (!teamRow) {
    const teams = await getWorkspaceTeams(ctx.organizationId);
    return {
      data: {
        found: false,
        message: `Team ${args.teamKey} not found.`,
        availableTeams: teams.map((t) => ({ key: t.key, name: t.name })),
      },
      citations: [],
    };
  }
  const result = await getTeamIssues(
    ctx.organizationId,
    teamRow.id,
    undefined,
    args.limit,
  );
  const items = result.items.slice(0, args.limit).map((row) => ({
    key: `${row.teamKey}-${row.number}`,
    title: row.title,
    state: row.stateName,
    priority: PRIORITY_LABELS[row.priority] ?? "No priority",
    assignee: row.assigneeName,
  }));
  return {
    data: untrusted({
      team: teamRow.key,
      totalCount: result.totalCount,
      items,
    }),
    citations: items.slice(0, 5).map((item) => ({
      id: `cite-${item.key}`,
      label: item.key,
      href: issueHref(ctx.workspaceSlug, item.key),
      kind: "issue" as const,
    })),
  };
}

export async function runListMyAssigned(
  ctx: AgentExecutionContext,
  args: z.infer<typeof listMyAssignedSchema>,
) {
  const result = await getAssignedIssues(
    ctx.organizationId,
    ctx.userId,
    args.limit,
  );
  const items = result.items.map((row) => ({
    key: `${row.teamKey}-${row.number}`,
    title: row.title,
    state: row.stateName,
    priority: PRIORITY_LABELS[row.priority] ?? "No priority",
    dueDate: row.dueDate,
  }));
  return {
    data: untrusted({ items, hasMore: result.hasMore }),
    citations: items.slice(0, 5).map((item) => ({
      id: `cite-${item.key}`,
      label: item.key,
      href: issueHref(ctx.workspaceSlug, item.key),
      kind: "issue" as const,
    })),
  };
}

export async function previewCreateIssue(
  ctx: AgentExecutionContext,
  args: z.infer<typeof createIssueToolSchema>,
): Promise<ToolProposalPreview | { error: string }> {
  const allowed = await hasWorkspacePermission(
    ctx.organizationId,
    "issue",
    "create",
  );
  if (!allowed) {
    return { error: "You don't have permission to create issues." };
  }
  const teamRow = await getTeamByKey(ctx.organizationId, args.teamKey);
  if (!teamRow) {
    return { error: `Team ${args.teamKey} was not found in this workspace.` };
  }
  let stateId: string | undefined;
  let resolvedStateName: string | undefined;
  if (args.stateName) {
    const states = await getTeamWorkflowStates(teamRow.id);
    const match = states.find(
      (s) => s.name.toLowerCase() === args.stateName?.toLowerCase(),
    );
    if (!match) {
      return {
        error: `State "${args.stateName}" not found in ${teamRow.key}. Valid states: ${states.map((s) => s.name).join(", ")}.`,
      };
    }
    stateId = match.id;
    resolvedStateName = match.name;
  }

  const changes: { field: string; from?: string; to: string }[] = [
    { field: "Team", to: `${teamRow.name} (${teamRow.key})` },
  ];
  if (resolvedStateName) {
    changes.push({ field: "State", to: resolvedStateName });
  }
  if (args.priority !== undefined) {
    changes.push({
      field: "Priority",
      to: PRIORITY_LABELS[args.priority] ?? "No priority",
    });
  }

  return {
    title: `Create issue in ${teamRow.key}`,
    summary: args.title,
    changes,
    normalizedArgs: {
      teamId: teamRow.id,
      teamKey: teamRow.key,
      title: args.title,
      description: args.description ?? null,
      priority: args.priority ?? 0,
      stateId,
    },
  };
}

export async function executeCreateIssue(
  ctx: AgentExecutionContext,
  args: Record<string, unknown>,
  proposalId?: string,
): Promise<ToolExecutionResult> {
  const allowed = await hasWorkspacePermission(
    ctx.organizationId,
    "issue",
    "create",
  );
  if (!allowed) {
    return { ok: false, summary: "Permission denied: issue:create." };
  }
  const teamId = String(args.teamId ?? "");
  const teamKey = String(args.teamKey ?? "");
  const title = String(args.title ?? "");
  const created = await createIssue({
    organizationId: ctx.organizationId,
    teamId,
    actorId: ctx.userId,
    title,
    description:
      typeof args.description === "string" ? args.description : undefined,
    priority: typeof args.priority === "number" ? args.priority : undefined,
    stateId: typeof args.stateId === "string" ? args.stateId : undefined,
  });
  const key = `${teamKey}-${created.number}`;
  await writeAuditEventSafely({
    organizationId: ctx.organizationId,
    actorId: ctx.userId,
    actorType: "ai_agent",
    action: "ai.tool_executed",
    entityType: "issue",
    entityId: created.id,
    metadata: {
      toolName: "create_issue",
      threadId: ctx.threadId,
      proposalId: proposalId ?? null,
      identifier: key,
    },
  });
  return {
    ok: true,
    summary: `Created ${key}: ${title}`,
    data: { id: created.id, key },
    previousState: null,
    citations: [
      {
        id: `cite-${key}`,
        label: key,
        href: issueHref(ctx.workspaceSlug, key),
        kind: "issue",
      },
    ],
    uiActions: [{ type: "refresh" }],
    undoAvailable: false,
  };
}

export async function previewUpdateIssue(
  ctx: AgentExecutionContext,
  args: z.infer<typeof updateIssueToolSchema>,
): Promise<ToolProposalPreview | { error: string }> {
  const allowed = await hasWorkspacePermission(
    ctx.organizationId,
    "issue",
    "update",
  );
  if (!allowed) {
    return { error: "You don't have permission to update issues." };
  }
  const existing = await getIssueByIdentifier(
    ctx.organizationId,
    args.identifier,
  );
  if (!existing) {
    return { error: `Issue ${args.identifier} was not found.` };
  }
  const key = `${existing.key}-${existing.number}`;
  const changes: { field: string; from?: string; to: string }[] = [];
  const normalized: Record<string, unknown> = {
    issueId: existing.id,
    identifier: key,
  };

  if (args.title !== undefined && args.title !== existing.title) {
    normalized.title = args.title;
    changes.push({ field: "Title", from: existing.title, to: args.title });
  }
  if (args.description !== undefined) {
    normalized.description = args.description;
    changes.push({ field: "Description", to: "Updated description" });
  }
  if (args.priority !== undefined && args.priority !== existing.priority) {
    normalized.priority = args.priority;
    changes.push({
      field: "Priority",
      from: PRIORITY_LABELS[existing.priority] ?? "No priority",
      to: PRIORITY_LABELS[args.priority] ?? "No priority",
    });
  }
  if (args.stateName) {
    const states = await getTeamWorkflowStates(existing.teamId);
    const match = states.find(
      (s) => s.name.toLowerCase() === args.stateName?.toLowerCase(),
    );
    if (!match) {
      return {
        error: `State "${args.stateName}" not found for ${key}. Valid states: ${states.map((s) => s.name).join(", ")}.`,
      };
    }
    if (match.id !== existing.stateId) {
      normalized.stateId = match.id;
      changes.push({
        field: "State",
        from: existing.stateName,
        to: match.name,
      });
    }
  }

  if (changes.length === 0) {
    return { error: `${key} already matches those values.` };
  }

  return {
    title: `Update ${key}`,
    summary: existing.title,
    changes,
    normalizedArgs: normalized,
  };
}

export async function executeUpdateIssue(
  ctx: AgentExecutionContext,
  args: Record<string, unknown>,
  proposalId?: string,
): Promise<ToolExecutionResult> {
  const allowed = await hasWorkspacePermission(
    ctx.organizationId,
    "issue",
    "update",
  );
  if (!allowed) {
    return { ok: false, summary: "Permission denied: issue:update." };
  }
  const identifier = String(args.identifier ?? "");
  const existing = await getIssueByIdentifier(ctx.organizationId, identifier);
  if (!existing) {
    return { ok: false, summary: `Issue ${identifier} not found.` };
  }
  const previousState: Record<string, unknown> = {
    issueId: existing.id,
    identifier: `${existing.key}-${existing.number}`,
    title: existing.title,
    description: existing.description,
    stateId: existing.stateId,
    priority: existing.priority,
  };
  await updateIssue({
    organizationId: ctx.organizationId,
    issueId: existing.id,
    actorId: ctx.userId,
    ...(typeof args.title === "string" ? { title: args.title } : {}),
    ...(typeof args.description === "string"
      ? { description: args.description }
      : {}),
    ...(typeof args.stateId === "string" ? { stateId: args.stateId } : {}),
    ...(typeof args.priority === "number" ? { priority: args.priority } : {}),
  });
  const key = `${existing.key}-${existing.number}`;
  await writeAuditEventSafely({
    organizationId: ctx.organizationId,
    actorId: ctx.userId,
    actorType: "ai_agent",
    action: "ai.tool_executed",
    entityType: "issue",
    entityId: existing.id,
    metadata: {
      toolName: "update_issue",
      threadId: ctx.threadId,
      proposalId: proposalId ?? null,
      identifier: key,
    },
  });
  return {
    ok: true,
    summary: `Updated ${key}.`,
    data: { id: existing.id, key },
    previousState,
    citations: [
      {
        id: `cite-${key}`,
        label: key,
        href: issueHref(ctx.workspaceSlug, key),
        kind: "issue",
      },
    ],
    uiActions: [{ type: "refresh" }],
    undoAvailable: true,
  };
}

export async function undoUpdateIssue(
  ctx: AgentExecutionContext,
  previousState: Record<string, unknown>,
  proposalId: string,
): Promise<ToolExecutionResult> {
  const allowed = await hasWorkspacePermission(
    ctx.organizationId,
    "issue",
    "update",
  );
  if (!allowed) {
    return { ok: false, summary: "Permission denied: issue:update." };
  }
  const issueId = String(previousState.issueId ?? "");
  const identifier = String(previousState.identifier ?? "");
  await updateIssue({
    organizationId: ctx.organizationId,
    issueId,
    actorId: ctx.userId,
    title:
      typeof previousState.title === "string" ? previousState.title : undefined,
    description:
      typeof previousState.description === "string" ||
      previousState.description === null
        ? previousState.description
        : undefined,
    stateId:
      typeof previousState.stateId === "string"
        ? previousState.stateId
        : undefined,
    priority:
      typeof previousState.priority === "number"
        ? previousState.priority
        : undefined,
  });
  await writeAuditEventSafely({
    organizationId: ctx.organizationId,
    actorId: ctx.userId,
    actorType: "ai_agent",
    action: "ai.proposal_undone",
    entityType: "issue",
    entityId: issueId,
    metadata: { toolName: "update_issue", proposalId, identifier },
  });
  return {
    ok: true,
    summary: `Reverted ${identifier} to its previous values.`,
    uiActions: [{ type: "refresh" }],
  };
}

export async function previewDeleteIssue(
  ctx: AgentExecutionContext,
  args: z.infer<typeof deleteIssueToolSchema>,
): Promise<ToolProposalPreview | { error: string }> {
  const allowed = await hasWorkspacePermission(
    ctx.organizationId,
    "issue",
    "delete",
  );
  if (!allowed) {
    return { error: "You don't have permission to delete issues." };
  }
  const existing = await getIssueByIdentifier(
    ctx.organizationId,
    args.identifier,
  );
  if (!existing) {
    return { error: `Issue ${args.identifier} was not found.` };
  }
  const key = `${existing.key}-${existing.number}`;
  return {
    title: `Delete ${key}`,
    summary: `${existing.title}. This cannot be undone.`,
    changes: [{ field: "Action", to: "Permanent delete" }],
    normalizedArgs: { issueId: existing.id, identifier: key },
  };
}

export async function executeDeleteIssue(
  ctx: AgentExecutionContext,
  args: Record<string, unknown>,
  proposalId?: string,
): Promise<ToolExecutionResult> {
  const allowed = await hasWorkspacePermission(
    ctx.organizationId,
    "issue",
    "delete",
  );
  if (!allowed) {
    return { ok: false, summary: "Permission denied: issue:delete." };
  }
  const issueId = String(args.issueId ?? "");
  const identifier = String(args.identifier ?? "");
  await deleteIssue({
    organizationId: ctx.organizationId,
    issueId,
    actorId: ctx.userId,
  });
  await writeAuditEventSafely({
    organizationId: ctx.organizationId,
    actorId: ctx.userId,
    actorType: "ai_agent",
    action: "ai.tool_executed",
    entityType: "issue",
    entityId: issueId,
    metadata: {
      toolName: "delete_issue",
      threadId: ctx.threadId,
      proposalId: proposalId ?? null,
      identifier,
    },
  });
  return {
    ok: true,
    summary: `Permanently deleted ${identifier}.`,
    uiActions: [{ type: "refresh" }],
    undoAvailable: false,
  };
}
