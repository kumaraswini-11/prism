import "server-only";

import { and, desc, eq, inArray } from "drizzle-orm";

import { db } from "@/db";
import { auditEvent, user } from "@/db/schema";

export type AuditEventInput = {
  organizationId?: string | null;
  actorId?: string | null;
  action: string;
  entityType?: string;
  entityId?: string;
  metadata?: Record<string, unknown>;
  actorType?: "user" | "system" | "api" | "ai_agent";
};

// Unexecuted insert builder — domain mutations are atomic with their audit
// event inside one db.batch (D11), so the write path composes statements
// rather than awaiting them one at a time. Plugin hooks keep using
// writeAuditEvent below, because they run after a committed plugin write
// and cannot share its transaction.
export function auditEventInsert({
  organizationId,
  actorId,
  action,
  entityType,
  entityId,
  metadata,
  actorType = "user",
}: AuditEventInput) {
  return db.insert(auditEvent).values({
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

// Synchronous by deliberate decision (plan 002 §2.3): at this scale the
// insert cost is negligible and correctness beats cleverness — a fire-and-forget
// write can be killed when a serverless response completes. Revisit with a
// durable job queue when background infrastructure lands.
export async function writeAuditEvent(event: AuditEventInput) {
  await auditEventInsert(event);
}

// Observability must never break the user-facing operation that produced it.
// Plugin-owned writes cannot share a DAL batch, so their callers use this
// awaited-but-contained variant: synchronous when healthy, non-fatal when the
// audit store itself is broken.
export async function writeAuditEventSafely(event: AuditEventInput) {
  try {
    await writeAuditEvent(event);
  } catch (error) {
    console.error("[audit] failed to write event", event.action, error);
  }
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
    .where(
      and(
        eq(auditEvent.organizationId, organizationId),
        // The workspace feed is a curated surface, not a raw dump of the
        // audit table: per-issue chatter (issue.updated, comment.created)
        // is noise without the issue's context and lives on the issue's
        // own timeline instead. New workspace-significant actions opt in
        // here deliberately.
        inArray(auditEvent.action, [
          "workspace.created",
          "workspace.updated",
          "member.invited",
          "member.joined",
          "member.removed",
          "member.role_changed",
          "member.invitation_canceled",
          "member.invitation_resent",
          "team.created",
          "team.updated",
          "team.key_updated",
          "team.archived",
          "team.unarchived",
          "team.deleted",
          "team.member_added",
          "team.member_removed",
          "project.created",
          "project.updated",
          "project.archived",
          "issue.created",
          "issue.deleted",
        ]),
      ),
    )
    .orderBy(desc(auditEvent.createdAt))
    .limit(limit);
}

// The per-entity half of the stream: an issue's (or project's) own history,
// backed by audit_event_entity_idx. Same join shape as getRecentActivity —
// one read pattern, two scopes.
export async function getEntityTimeline(
  organizationId: string,
  entityType: string,
  entityId: string,
  limit = 50,
) {
  return db
    .select({
      id: auditEvent.id,
      action: auditEvent.action,
      actorType: auditEvent.actorType,
      actorName: user.name,
      actorImage: user.image,
      metadata: auditEvent.metadata,
      createdAt: auditEvent.createdAt,
    })
    .from(auditEvent)
    .leftJoin(user, eq(auditEvent.actorId, user.id))
    .where(
      and(
        eq(auditEvent.organizationId, organizationId),
        eq(auditEvent.entityType, entityType),
        eq(auditEvent.entityId, entityId),
      ),
    )
    .orderBy(desc(auditEvent.createdAt))
    .limit(limit);
}
