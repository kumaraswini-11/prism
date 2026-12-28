import "server-only";

import { z } from "zod";

import { getRecentActivity } from "@/data/audit";
import { createComment } from "@/data/comment";
import { getTeamCycles } from "@/data/cycle";
import { getIssueByIdentifier } from "@/data/issue";
import { getWorkspaceProjects } from "@/data/project";
import { getTeamByKey, getWorkspaceTeams } from "@/data/team";
import { getTeamWorkflowStates } from "@/data/workflow";
import { getWorkspaceMembers } from "@/data/workspace";
import {
  checkPermissionOrError,
  logAiToolAudit,
  untrusted,
} from "@/features/agent/tools/helpers";
import type {
  AgentExecutionContext,
  ToolExecutionResult,
  ToolProposalPreview,
} from "@/features/agent/tools/types";

export const listWorkflowStatesSchema = z.object({
  teamKey: z.string().trim().min(1).max(12),
});

export const listCyclesSchema = z.object({
  teamKey: z.string().trim().min(1).max(12),
});

export const addCommentToolSchema = z.object({
  identifier: z.string().trim().min(3).max(30),
  body: z.string().trim().min(1).max(4000),
});

export const navigateWorkspaceSchema = z.object({
  destination: z.enum(["home", "my-work", "projects", "team-issues", "issue"]),
  teamKey: z.string().trim().min(1).max(12).optional(),
  issueKey: z.string().trim().min(3).max(30).optional(),
});

export const openCreateDraftSchema = z.object({
  teamKey: z.string().trim().min(1).max(12).optional(),
});

export async function runListTeams(ctx: AgentExecutionContext) {
  const teams = await getWorkspaceTeams(ctx.organizationId);
  return {
    data: untrusted(
      teams.map((t) => ({
        key: t.key,
        name: t.name,
        memberCount: t.memberCount,
      })),
    ),
  };
}

export async function runListWorkflowStates(
  ctx: AgentExecutionContext,
  args: z.infer<typeof listWorkflowStatesSchema>,
) {
  const teamRow = await getTeamByKey(ctx.organizationId, args.teamKey);
  if (!teamRow) {
    return {
      data: { found: false, message: `Team ${args.teamKey} not found.` },
    };
  }
  const states = await getTeamWorkflowStates(teamRow.id);
  return {
    data: {
      team: teamRow.key,
      untrustedWorkspaceData: states.map((s) => ({
        name: s.name,
        category: s.category,
        isDefault: s.isDefault,
      })),
    },
  };
}

export async function runListProjects(ctx: AgentExecutionContext) {
  const projects = await getWorkspaceProjects(ctx.organizationId);
  return {
    data: {
      untrustedWorkspaceData: projects.slice(0, 25).map((p) => ({
        id: p.id,
        name: p.name,
        status: p.status,
        lead: p.leadName,
        targetDate: p.targetDate,
      })),
    },
    citations: [
      {
        id: "cite-projects",
        label: "Projects",
        href: `/${ctx.workspaceSlug}/projects`,
        kind: "project" as const,
      },
    ],
  };
}

export async function runListMembers(ctx: AgentExecutionContext) {
  const members = await getWorkspaceMembers(ctx.organizationId);
  return {
    data: {
      untrustedWorkspaceData: members.map((m) => ({
        name: m.name,
        role: m.role,
      })),
    },
  };
}

export async function runListCycles(
  ctx: AgentExecutionContext,
  args: z.infer<typeof listCyclesSchema>,
) {
  const teamRow = await getTeamByKey(ctx.organizationId, args.teamKey);
  if (!teamRow) {
    return {
      data: { found: false, message: `Team ${args.teamKey} not found.` },
    };
  }
  const result = await getTeamCycles(ctx.organizationId, teamRow.id, 12);
  return {
    data: {
      team: teamRow.key,
      untrustedWorkspaceData: result.items.map((c) => ({
        number: c.number,
        name: c.name,
        status: c.status,
        startsOn: c.startsOn,
        endsOn: c.endsOn,
      })),
    },
  };
}

export async function previewAddComment(
  ctx: AgentExecutionContext,
  args: z.infer<typeof addCommentToolSchema>,
): Promise<ToolProposalPreview | { error: string }> {
  const denied = await checkPermissionOrError(
    ctx,
    "comment",
    "create",
    "add comments",
  );
  if (denied) return { error: denied };
  const existing = await getIssueByIdentifier(
    ctx.organizationId,
    args.identifier,
  );
  if (!existing) {
    return { error: `Issue ${args.identifier} was not found.` };
  }
  const key = `${existing.key}-${existing.number}`;
  return {
    title: `Comment on ${key}`,
    summary: existing.title,
    changes: [
      {
        field: "Comment",
        to: args.body.length > 80 ? `${args.body.slice(0, 80)}…` : args.body,
      },
    ],
    normalizedArgs: {
      issueId: existing.id,
      identifier: key,
      body: args.body,
    },
  };
}

export async function executeAddComment(
  ctx: AgentExecutionContext,
  args: Record<string, unknown>,
  proposalId?: string,
): Promise<ToolExecutionResult> {
  const denied = await checkPermissionOrError(
    ctx,
    "comment",
    "create",
    "add comments",
  );
  if (denied) return { ok: false, summary: denied };
  const issueId = String(args.issueId ?? "");
  const identifier = String(args.identifier ?? "");
  const body = String(args.body ?? "");
  const created = await createComment({
    organizationId: ctx.organizationId,
    issueId,
    actorId: ctx.userId,
    body,
  });
  await logAiToolAudit({
    ctx,
    toolName: "add_comment",
    entityType: "comment",
    entityId: created.id,
    proposalId,
    metadata: { identifier },
  });
  return {
    ok: true,
    summary: `Added comment on ${identifier}.`,
    citations: [
      {
        id: `cite-${identifier}`,
        label: identifier,
        href: `/${ctx.workspaceSlug}/issues/${identifier}`,
        kind: "comment",
      },
    ],
    uiActions: [{ type: "refresh" }],
    undoAvailable: false,
  };
}

export async function runGetActivityFeed(ctx: AgentExecutionContext) {
  const rows = await getRecentActivity(ctx.organizationId, 15);
  return {
    data: {
      untrustedWorkspaceData: rows.map((row) => ({
        action: row.action,
        actor: row.actorName ?? row.actorType,
        entityType: row.entityType,
        createdAt: row.createdAt.toISOString(),
      })),
    },
  };
}

export async function runNavigateWorkspace(
  ctx: AgentExecutionContext,
  args: z.infer<typeof navigateWorkspaceSchema>,
) {
  let href = `/${ctx.workspaceSlug}`;
  if (args.destination === "my-work") {
    href = `/${ctx.workspaceSlug}/my-work`;
  } else if (args.destination === "projects") {
    href = `/${ctx.workspaceSlug}/projects`;
  } else if (args.destination === "team-issues" && args.teamKey) {
    href = `/${ctx.workspaceSlug}/teams/${args.teamKey.toUpperCase()}/issues`;
  } else if (args.destination === "issue" && args.issueKey) {
    href = `/${ctx.workspaceSlug}/issues/${args.issueKey.toUpperCase()}`;
  }
  return {
    data: { navigatedTo: href },
    uiActions: [{ type: "navigate_to" as const, href }],
  };
}

export async function runOpenCreateDraft(
  ctx: AgentExecutionContext,
  args: z.infer<typeof openCreateDraftSchema>,
) {
  let teamId: string | undefined;
  if (args.teamKey) {
    const teamRow = await getTeamByKey(ctx.organizationId, args.teamKey);
    teamId = teamRow?.id;
  }
  return {
    data: { openedDraft: true, teamKey: args.teamKey ?? null },
    uiActions: [
      { type: "open_create_draft" as const, entity: "issue" as const, teamId },
    ],
  };
}
