import { index, jsonb, pgTable, text, timestamp } from "drizzle-orm/pg-core";

import { organization, user } from "./auth";

// Audit events are foundational infrastructure (blueprint Decision 6), not a
// bolt-on: membership, security, and eventually automation/integration/AI
// actions all write here. actorType distinguishes humans from system and
// future AI actors from day one — retrofitting that distinction later would
// mean reinterpreting historical rows.
export const auditEvent = pgTable(
  "audit_event",
  {
    id: text("id").primaryKey(),
    // Nullable: some security events (sign-in, failed attempts) legitimately
    // precede or exist outside any workspace context.
    organizationId: text("organization_id").references(() => organization.id, {
      onDelete: "cascade",
    }),
    actorId: text("actor_id").references(() => user.id, {
      onDelete: "set null",
    }),
    // "user" | "system" | "api" | future "ai_agent" — validated at the write
    // path, not the schema, so future actor types don't need migrations.
    actorType: text("actor_type").notNull().default("user"),
    // Dot-namespaced action strings: "member.invited", "workspace.created", …
    action: text("action").notNull(),
    entityType: text("entity_type"),
    entityId: text("entity_id"),
    metadata: jsonb("metadata"),
    createdAt: timestamp("created_at").defaultNow().notNull(),
  },
  (table) => [
    // The canonical query shape: a workspace's events, newest first.
    index("audit_event_org_created_idx").on(
      table.organizationId,
      table.createdAt,
    ),
    // The entity timeline shape: every event for one issue/project/team,
    // merged with comments on the detail page.
    index("audit_event_entity_idx").on(
      table.organizationId,
      table.entityType,
      table.entityId,
      table.createdAt,
    ),
  ],
);
