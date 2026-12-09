"use server";

import { refresh } from "next/cache";
import { z } from "zod";

import { createComment, deleteComment } from "@/data/comment";
import { createIssue, deleteIssue, updateIssue } from "@/data/issue";
import { requireWorkspacePermission, toActionError } from "@/data/workspace";
import {
  createCommentSchema,
  createIssueSchema,
  updateIssueSchema,
} from "@/features/issue/schemas";

function validationFailure(error: z.ZodError) {
  const flattened = z.flattenError(error);
  return {
    error: "Check the highlighted fields.",
    fieldErrors: flattened.fieldErrors,
  };
}

export async function createIssueAction(slug: string, values: unknown) {
  const parsed = createIssueSchema.safeParse(values);
  if (!parsed.success) {
    return validationFailure(parsed.error);
  }
  try {
    const { workspace, session } = await requireWorkspacePermission(slug, {
      issue: ["create"],
    });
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
      parentId: parsed.data.parentId ?? null,
      dueDate: parsed.data.dueDate || null,
      labelIds: parsed.data.labelIds,
    });
    refresh();
    return { ok: true as const, id: result.id, number: result.number };
  } catch (error) {
    return toActionError(error);
  }
}

export async function updateIssueAction(slug: string, values: unknown) {
  const parsed = updateIssueSchema.safeParse(values);
  if (!parsed.success) {
    return validationFailure(parsed.error);
  }
  try {
    const { workspace, session } = await requireWorkspacePermission(slug, {
      issue: ["update"],
    });
    const { issueId, ...fields } = parsed.data;
    await updateIssue({
      organizationId: workspace.id,
      actorId: session.user.id,
      issueId,
      ...fields,
      dueDate: fields.dueDate || null,
    });
    refresh();
    return { ok: true as const };
  } catch (error) {
    return toActionError(error);
  }
}

export async function deleteIssueAction(slug: string, issueId: unknown) {
  if (typeof issueId !== "string" || issueId.length === 0) {
    return { error: "Invalid issue." };
  }
  try {
    const { workspace, session } = await requireWorkspacePermission(slug, {
      issue: ["delete"],
    });
    await deleteIssue({
      organizationId: workspace.id,
      actorId: session.user.id,
      issueId,
    });
    refresh();
    return { ok: true as const };
  } catch (error) {
    return toActionError(error);
  }
}

export async function createCommentAction(slug: string, values: unknown) {
  const parsed = createCommentSchema.safeParse(values);
  if (!parsed.success) {
    return validationFailure(parsed.error);
  }
  try {
    const { workspace, session } = await requireWorkspacePermission(slug, {
      comment: ["create"],
    });
    await createComment({
      organizationId: workspace.id,
      actorId: session.user.id,
      issueId: parsed.data.issueId,
      body: parsed.data.body,
    });
    refresh();
    return { ok: true as const };
  } catch (error) {
    return toActionError(error);
  }
}

// Ownership narrowing happens in the DAL — the role grants the capability,
// the data layer verifies possession. An admin deleting someone else's
// comment is intentionally impossible in v1.
export async function deleteCommentAction(slug: string, commentId: unknown) {
  if (typeof commentId !== "string" || commentId.length === 0) {
    return { error: "Invalid comment." };
  }
  try {
    const { workspace, session } = await requireWorkspacePermission(slug, {
      comment: ["delete"],
    });
    await deleteComment({
      organizationId: workspace.id,
      actorId: session.user.id,
      commentId,
    });
    refresh();
    return { ok: true as const };
  } catch (error) {
    return toActionError(error);
  }
}
