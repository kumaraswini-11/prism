import "server-only";

import { and, asc, eq } from "drizzle-orm";
import { cache } from "react";

import { sliceWindow } from "@/data/_guards";
import { auditEventInsert } from "@/data/audit";
import { PermissionDeniedError } from "@/data/errors";
import { db } from "@/db";
import { comment, user } from "@/db/schema";

// Flat comments on an issue, oldest first — a conversation reads
// chronologically even though the timeline around it reads newest-first.
export const getIssueComments = cache(
  async (organizationId: string, issueId: string, limit = 200) => {
    const rows = await db
      .select({
        id: comment.id,
        body: comment.body,
        authorId: comment.authorId,
        authorName: user.name,
        authorImage: user.image,
        createdAt: comment.createdAt,
      })
      .from(comment)
      .leftJoin(user, eq(user.id, comment.authorId))
      .where(
        and(
          eq(comment.organizationId, organizationId),
          eq(comment.issueId, issueId),
        ),
      )
      .orderBy(asc(comment.createdAt))
      .limit(limit + 1);
    return sliceWindow(rows, limit);
  },
);

export async function createComment({
  organizationId,
  issueId,
  actorId,
  body,
}: {
  organizationId: string;
  issueId: string;
  actorId: string;
  body: string;
}) {
  const id = crypto.randomUUID();
  await db.batch([
    db.insert(comment).values({
      id,
      organizationId,
      issueId,
      authorId: actorId,
      body,
    }),
    auditEventInsert({
      organizationId,
      actorId,
      action: "comment.created",
      entityType: "issue",
      entityId: issueId,
      metadata: { commentId: id },
    }),
  ]);
  return { id };
}

// Delete-own (D13): the role grants the capability, ownership is verified
// here — capability in the access controller, possession in the data layer.
export async function deleteComment({
  organizationId,
  commentId,
  actorId,
}: {
  organizationId: string;
  commentId: string;
  actorId: string;
}) {
  const rows = await db
    .select({ authorId: comment.authorId })
    .from(comment)
    .where(
      and(
        eq(comment.id, commentId),
        eq(comment.organizationId, organizationId),
      ),
    )
    .limit(1);
  const row = rows[0];
  if (!row) {
    return;
  }
  if (row.authorId !== actorId) {
    throw new PermissionDeniedError("You can only delete your own comments.");
  }
  await db
    .delete(comment)
    .where(
      and(
        eq(comment.id, commentId),
        eq(comment.organizationId, organizationId),
      ),
    );
}
