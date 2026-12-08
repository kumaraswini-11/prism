import "server-only";

import { db } from "@/db";
import { auditEvent } from "@/db/schema";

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
