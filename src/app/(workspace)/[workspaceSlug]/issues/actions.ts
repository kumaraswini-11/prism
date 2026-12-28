"use server";

import { createComment, deleteComment } from "@/data/comment";
import {
  createIssue,
  deleteIssue,
  reorderIssue,
  updateIssue,
} from "@/data/issue-writes";
import { createSavedView, deleteSavedView } from "@/data/saved-view";
import { runWorkspaceAction } from "@/data/workspace";
import {
  normalizeForSerialization,
  parseIssueFilters,
  serializeFilters,
} from "@/features/issue/filter-params";
import {
  createCommentSchema,
  createIssueSchema,
  reorderIssueSchema,
  saveViewSchema,
  updateIssueSchema,
} from "@/features/issue/schemas";
import { actionError, validationFailure } from "@/lib/action-helpers";
import { idSchema } from "@/lib/validation";

export async function createIssueAction(slug: string, values: unknown) {
  const parsed = createIssueSchema.safeParse(values);
  if (!parsed.success) {
    return validationFailure(parsed.error);
  }
  return runWorkspaceAction(
    slug,
    { issue: ["create"] },
    async ({ workspace, session }) => {
      const result = await createIssue({
        organizationId: workspace.id,
        actorId: session.user.id,
        teamId: parsed.data.teamId,
        title: parsed.data.title,
        description: parsed.data.description || null,
        stateId: parsed.data.stateId,
        priority: parsed.data.priority,
        estimate: parsed.data.estimate ?? null,
        assigneeId: parsed.data.assigneeId ?? null,
        projectId: parsed.data.projectId ?? null,
        cycleId: parsed.data.cycleId ?? null,
        parentId: parsed.data.parentId ?? null,
        dueDate: parsed.data.dueDate || null,
        labelIds: parsed.data.labelIds,
      });
      return { ok: true as const, id: result.id, number: result.number };
    },
  );
}

export async function updateIssueAction(slug: string, values: unknown) {
  const parsed = updateIssueSchema.safeParse(values);
  if (!parsed.success) {
    return validationFailure(parsed.error);
  }
  return runWorkspaceAction(
    slug,
    { issue: ["update"] },
    async ({ workspace, session }) => {
      const { issueId, dueDate, ...fields } = parsed.data;
      await updateIssue({
        organizationId: workspace.id,
        actorId: session.user.id,
        issueId,
        ...fields,
        // Preserve undefined so partial updates never clear dueDate silently.
        ...(dueDate !== undefined ? { dueDate: dueDate || null } : {}),
      });
      return { ok: true as const };
    },
  );
}

export async function deleteIssueAction(slug: string, issueId: unknown) {
  const parsedId = idSchema.safeParse(issueId);
  if (!parsedId.success) {
    return actionError("validation", "Invalid issue.");
  }
  return runWorkspaceAction(
    slug,
    { issue: ["delete"] },
    async ({ workspace, session }) => {
      await deleteIssue({
        organizationId: workspace.id,
        actorId: session.user.id,
        issueId: parsedId.data,
      });
      return { ok: true as const };
    },
  );
}

export async function createCommentAction(slug: string, values: unknown) {
  const parsed = createCommentSchema.safeParse(values);
  if (!parsed.success) {
    return validationFailure(parsed.error);
  }
  return runWorkspaceAction(
    slug,
    { comment: ["create"] },
    async ({ workspace, session }) => {
      await createComment({
        organizationId: workspace.id,
        actorId: session.user.id,
        issueId: parsed.data.issueId,
        body: parsed.data.body,
      });
      return { ok: true as const };
    },
  );
}

// Ownership narrowing happens in the DAL — the role grants the capability,
// the data layer verifies possession. An admin deleting someone else's
// comment is intentionally impossible in v1.
export async function deleteCommentAction(slug: string, commentId: unknown) {
  const parsedId = idSchema.safeParse(commentId);
  if (!parsedId.success) {
    return actionError("validation", "Invalid comment.");
  }
  return runWorkspaceAction(
    slug,
    { comment: ["delete"] },
    async ({ workspace, session }) => {
      await deleteComment({
        organizationId: workspace.id,
        actorId: session.user.id,
        commentId: parsedId.data,
      });
      return { ok: true as const };
    },
  );
}

// The board's write endpoint. Neighbor keys — never indexes — cross the
// boundary; the server owns key generation, validation, and the atomic
// state+position write. Revalidation is deliberately absent: the board
// carries its own optimistic ordering and errors roll back client-side.
export async function reorderIssueAction(slug: string, values: unknown) {
  const parsed = reorderIssueSchema.safeParse(values);
  if (!parsed.success) {
    return actionError("validation", "That move is not valid.");
  }
  return runWorkspaceAction(
    slug,
    { issue: ["update"] },
    async ({ workspace, session }) => {
      const result = await reorderIssue({
        organizationId: workspace.id,
        issueId: parsed.data.issueId,
        actorId: session.user.id,
        stateId: parsed.data.stateId,
        beforeKey: parsed.data.beforeKey,
        afterKey: parsed.data.afterKey,
      });
      return { ok: true as const, orderKey: result.orderKey };
    },
    { revalidate: false },
  );
}

// Canonicalize the saved query through the exact URL filter parsers so
// arbitrary paths/schemes/unknown params can never be persisted or linked.
function canonicalizeViewQuery(rawQuery: string): string | null {
  const params = new URLSearchParams(rawQuery.slice(1));
  const record: Record<string, string | string[] | undefined> = {};
  for (const key of new Set(params.keys())) {
    const all = params.getAll(key);
    record[key] = all.length > 1 ? all : all[0];
  }
  const canonical = serializeFilters(
    normalizeForSerialization(parseIssueFilters(record)),
  );
  return canonical.startsWith("?") ? canonical : null;
}

// Saved views are workspace-shared by v1 decision — creation follows the
// same permission as updating the team itself.
export async function saveViewAction(slug: string, values: unknown) {
  const parsed = saveViewSchema.safeParse(values);
  if (!parsed.success) {
    return validationFailure(
      parsed.error,
      "A view needs a valid name and filter query.",
    );
  }
  const canonicalQuery = canonicalizeViewQuery(parsed.data.query);
  if (!canonicalQuery) {
    return actionError(
      "validation",
      "Apply at least one valid filter before saving a view.",
    );
  }
  return runWorkspaceAction(
    slug,
    { savedView: ["create"] },
    async ({ workspace, session }) => {
      await createSavedView({
        organizationId: workspace.id,
        teamId: parsed.data.teamId,
        actorId: session.user.id,
        name: parsed.data.name,
        query: canonicalQuery,
      });
      return { ok: true as const };
    },
  );
}

export async function deleteViewAction(slug: string, viewId: unknown) {
  const parsedId = idSchema.safeParse(viewId);
  if (!parsedId.success) {
    return actionError("validation", "Invalid view.");
  }
  return runWorkspaceAction(
    slug,
    { savedView: ["delete"] },
    async ({ workspace, session }) => {
      await deleteSavedView({
        organizationId: workspace.id,
        actorId: session.user.id,
        viewId: parsedId.data,
      });
      return { ok: true as const };
    },
  );
}
