import "server-only";

import { and, desc, eq, isNull, or } from "drizzle-orm";

import { db } from "@/db";
import { aiMemory } from "@/db/schema";

export type AiMemoryScope = "user" | "workspace";

export async function listAiMemories({
  organizationId,
  userId,
  includeWorkspace = true,
  limit = 40,
}: {
  organizationId: string;
  userId: string;
  includeWorkspace?: boolean;
  limit?: number;
}) {
  const scopeFilter = includeWorkspace
    ? or(
        and(eq(aiMemory.scope, "user"), eq(aiMemory.userId, userId)),
        and(eq(aiMemory.scope, "workspace"), isNull(aiMemory.userId)),
      )
    : and(eq(aiMemory.scope, "user"), eq(aiMemory.userId, userId));

  return db
    .select({
      id: aiMemory.id,
      scope: aiMemory.scope,
      key: aiMemory.key,
      content: aiMemory.content,
      updatedAt: aiMemory.updatedAt,
    })
    .from(aiMemory)
    .where(and(eq(aiMemory.organizationId, organizationId), scopeFilter))
    .orderBy(desc(aiMemory.updatedAt))
    .limit(limit);
}

export async function upsertAiMemory({
  organizationId,
  userId,
  scope,
  key,
  content,
}: {
  organizationId: string;
  userId: string;
  scope: AiMemoryScope;
  key: string;
  content: string;
}) {
  const cleanKey = key.trim().slice(0, 80);
  const cleanContent = content.trim().slice(0, 600);
  const ownerId = scope === "user" ? userId : null;

  const existing = await db
    .select({ id: aiMemory.id })
    .from(aiMemory)
    .where(
      and(
        eq(aiMemory.organizationId, organizationId),
        eq(aiMemory.scope, scope),
        ownerId ? eq(aiMemory.userId, ownerId) : isNull(aiMemory.userId),
        eq(aiMemory.key, cleanKey),
      ),
    )
    .limit(1);

  if (existing[0]) {
    const [updated] = await db
      .update(aiMemory)
      .set({ content: cleanContent, updatedAt: new Date() })
      .where(
        and(
          eq(aiMemory.id, existing[0].id),
          eq(aiMemory.organizationId, organizationId),
        ),
      )
      .returning();
    if (!updated) {
      throw new Error("Failed to update AI memory.");
    }
    return updated;
  }

  const [created] = await db
    .insert(aiMemory)
    .values({
      id: crypto.randomUUID(),
      organizationId,
      userId: ownerId,
      scope,
      key: cleanKey,
      content: cleanContent,
    })
    .returning();
  if (!created) {
    throw new Error("Failed to save AI memory.");
  }
  return created;
}

export async function deleteAiMemory({
  organizationId,
  userId,
  memoryId,
  canManageWorkspace,
}: {
  organizationId: string;
  userId: string;
  memoryId: string;
  canManageWorkspace: boolean;
}) {
  const rows = await db
    .select({ id: aiMemory.id, scope: aiMemory.scope, userId: aiMemory.userId })
    .from(aiMemory)
    .where(
      and(
        eq(aiMemory.id, memoryId),
        eq(aiMemory.organizationId, organizationId),
      ),
    )
    .limit(1);
  const target = rows[0];
  if (!target) {
    return { deleted: false, reason: "not_found" as const };
  }
  if (target.scope === "user" && target.userId !== userId) {
    return { deleted: false, reason: "forbidden" as const };
  }
  if (target.scope === "workspace" && !canManageWorkspace) {
    return { deleted: false, reason: "forbidden" as const };
  }
  await db
    .delete(aiMemory)
    .where(
      and(
        eq(aiMemory.id, memoryId),
        eq(aiMemory.organizationId, organizationId),
      ),
    );
  return { deleted: true as const };
}
