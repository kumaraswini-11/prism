import "server-only";

import { desc, eq } from "drizzle-orm";

import { db } from "@/db";
import { auditEvent, user } from "@/db/schema";

// Synchronous by deliberate decision (plan 002 §2.3): at this scale the
// insert cost is negligible and correctness beats cleverness — a fire-and-forget
// write can be killed when a serverless response completes. Revisit with a
// durable job queue when background infrastructure lands.
export async function writeAuditEvent({
  organizationId,
  actorId,
  action,
  entityType,
  entityId,
  metadata,
  actorType = "user",
}: {
  organizationId?: string | null;
  actorId?: string | null;
  action: string;
  entityType?: string;
  entityId?: string;
  metadata?: Record<string, unknown>;
  actorType?: "user" | "system" | "api";
}) {
  await db.insert(auditEvent).values({
    id: crypto.randomUUID(),
    organizationId: organizationId ?? null,
    actorId: actorId ?? null,
    actorType,
    action,
    entityType,
    entityId,
    metadata,
  });
}

// Recent activity for a workspace — the readable half of the events
// infrastructure. Authorization is not re-checked here: callers reach this
// only after requireWorkspaceAccess has established membership, which is the
// single resolution path. Actor name joined for display; set-null actors
// (deleted users) degrade to null and render as "A former member".
export async function getRecentActivity(organizationId: string, limit = 20) {
  return db
    .select({
      id: auditEvent.id,
      action: auditEvent.action,
      actorType: auditEvent.actorType,
      actorName: user.name,
      entityType: auditEvent.entityType,
      metadata: auditEvent.metadata,
      createdAt: auditEvent.createdAt,
    })
    .from(auditEvent)
    .leftJoin(user, eq(auditEvent.actorId, user.id))
    .where(eq(auditEvent.organizationId, organizationId))
    .orderBy(desc(auditEvent.createdAt))
    .limit(limit);
}
