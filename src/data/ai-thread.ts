import "server-only";

import { and, asc, desc, eq } from "drizzle-orm";

import { db } from "@/db";
import { aiMessage, aiProposal, aiThread } from "@/db/schema";

export type AiThreadMode = "ask" | "auto_safe";

export async function listAiThreads(
  organizationId: string,
  userId: string,
  limit = 30,
) {
  return db
    .select({
      id: aiThread.id,
      title: aiThread.title,
      mode: aiThread.mode,
      createdAt: aiThread.createdAt,
      updatedAt: aiThread.updatedAt,
    })
    .from(aiThread)
    .where(
      and(
        eq(aiThread.organizationId, organizationId),
        eq(aiThread.userId, userId),
      ),
    )
    .orderBy(desc(aiThread.updatedAt))
    .limit(limit);
}

export async function getAiThread(
  organizationId: string,
  userId: string,
  threadId: string,
) {
  const rows = await db
    .select()
    .from(aiThread)
    .where(
      and(
        eq(aiThread.id, threadId),
        eq(aiThread.organizationId, organizationId),
        eq(aiThread.userId, userId),
      ),
    )
    .limit(1);
  return rows[0] ?? null;
}

export async function createAiThread({
  organizationId,
  userId,
  title = "New conversation",
  mode = "ask",
  contextSnapshot,
}: {
  organizationId: string;
  userId: string;
  title?: string;
  mode?: AiThreadMode;
  contextSnapshot?: Record<string, unknown>;
}) {
  const id = crypto.randomUUID();
  const [created] = await db
    .insert(aiThread)
    .values({
      id,
      organizationId,
      userId,
      title: title.slice(0, 120),
      mode,
      contextSnapshot: contextSnapshot ?? null,
    })
    .returning();
  if (!created) {
    throw new Error("Failed to create AI thread.");
  }
  return created;
}

export async function updateAiThread({
  organizationId,
  userId,
  threadId,
  mode,
  title,
}: {
  organizationId: string;
  userId: string;
  threadId: string;
  mode?: AiThreadMode;
  title?: string;
}) {
  const patch: Record<string, unknown> = { updatedAt: new Date() };
  if (mode !== undefined) patch.mode = mode;
  if (title !== undefined) patch.title = title.slice(0, 120);
  const rows = await db
    .update(aiThread)
    .set(patch)
    .where(
      and(
        eq(aiThread.id, threadId),
        eq(aiThread.organizationId, organizationId),
        eq(aiThread.userId, userId),
      ),
    )
    .returning();
  return rows[0] ?? null;
}

export async function deleteAiThread({
  organizationId,
  userId,
  threadId,
}: {
  organizationId: string;
  userId: string;
  threadId: string;
}) {
  const rows = await db
    .delete(aiThread)
    .where(
      and(
        eq(aiThread.id, threadId),
        eq(aiThread.organizationId, organizationId),
        eq(aiThread.userId, userId),
      ),
    )
    .returning({ id: aiThread.id });
  return Boolean(rows[0]);
}

export async function getAiThreadMessages(
  organizationId: string,
  userId: string,
  threadId: string,
  limit = 100,
) {
  const thread = await getAiThread(organizationId, userId, threadId);
  if (!thread) {
    return null;
  }
  const [messages, proposals] = await Promise.all([
    db
      .select({
        id: aiMessage.id,
        role: aiMessage.role,
        parts: aiMessage.parts,
        createdAt: aiMessage.createdAt,
      })
      .from(aiMessage)
      .where(
        and(
          eq(aiMessage.threadId, threadId),
          eq(aiMessage.organizationId, organizationId),
        ),
      )
      .orderBy(asc(aiMessage.createdAt))
      .limit(limit),
    db
      .select({
        id: aiProposal.id,
        toolName: aiProposal.toolName,
        tier: aiProposal.tier,
        title: aiProposal.title,
        summary: aiProposal.summary,
        changes: aiProposal.changes,
        status: aiProposal.status,
        previousState: aiProposal.previousState,
        createdAt: aiProposal.createdAt,
      })
      .from(aiProposal)
      .where(
        and(
          eq(aiProposal.threadId, threadId),
          eq(aiProposal.organizationId, organizationId),
          eq(aiProposal.requestedBy, userId),
        ),
      )
      .orderBy(asc(aiProposal.createdAt)),
  ]);
  return { thread, messages, proposals };
}

export async function appendAiMessage({
  id = crypto.randomUUID(),
  threadId,
  organizationId,
  role,
  parts,
  model,
  inputTokens,
  outputTokens,
  latencyMs,
  titleFromFirstMessage,
}: {
  id?: string;
  threadId: string;
  organizationId: string;
  role: "user" | "assistant" | "tool";
  parts: unknown;
  model?: string | null;
  inputTokens?: number | null;
  outputTokens?: number | null;
  latencyMs?: number | null;
  titleFromFirstMessage?: string;
}) {
  const threadPatch: Record<string, unknown> = { updatedAt: new Date() };
  if (titleFromFirstMessage) {
    threadPatch.title = titleFromFirstMessage.trim().slice(0, 60);
  }
  await db.batch([
    db.insert(aiMessage).values({
      id,
      threadId,
      organizationId,
      role,
      parts,
      model: model ?? null,
      inputTokens: inputTokens ?? null,
      outputTokens: outputTokens ?? null,
      latencyMs: latencyMs ?? null,
    }),
    db
      .update(aiThread)
      .set(threadPatch)
      .where(
        and(
          eq(aiThread.id, threadId),
          eq(aiThread.organizationId, organizationId),
        ),
      ),
  ]);
  return id;
}
