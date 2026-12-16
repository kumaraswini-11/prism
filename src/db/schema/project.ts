import {
  date,
  foreignKey,
  index,
  pgEnum,
  pgTable,
  text,
  timestamp,
  unique,
} from "drizzle-orm/pg-core";

import { PROJECT_STATUS_VALUES } from "@/lib/project-status";

import { organization, user } from "./auth";

// Linear-style status lifecycle. Paused covers "started but shelved";
// archived is separate and orthogonal — an archive hides the project from
// navigation without rewriting its lifecycle.
export const projectStatus = pgEnum("project_status", PROJECT_STATUS_VALUES);

// Workspace-scoped in v1: a project's teams are derived from its issues, so
// there is no join table and no invariant to enforce. Projects group issues;
// they are never a prerequisite for creating one.
export const project = pgTable(
  "project",
  {
    id: text("id").primaryKey(),
    organizationId: text("organization_id")
      .notNull()
      .references(() => organization.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    description: text("description"),
    // Visual identity (lib/entity-icon.ts vocabulary) — same contract as
    // team_settings: curated icon name + palette key, nullable with an
    // initial-letter fallback tile.
    icon: text("icon"),
    color: text("color"),
    status: projectStatus("status").notNull().default("planned"),
    leadId: text("lead_id").references(() => user.id, {
      onDelete: "set null",
    }),
    startDate: date("start_date"),
    targetDate: date("target_date"),
    archivedAt: timestamp("archived_at"),
    createdAt: timestamp("created_at").defaultNow().notNull(),
    updatedAt: timestamp("updated_at")
      .defaultNow()
      .$onUpdate(() => new Date())
      .notNull(),
  },
  (table) => [
    // Composite FK target for issue (organization_id, project_id).
    unique("project_org_id_unique").on(table.organizationId, table.id),
  ],
);

// Health is the lead's honest self-assessment on a project update — a
// marker, not a computed metric. Computed progress (done/total) lives
// nowhere in the schema: it is derived from the project's issues at read
// time, so it can never disagree with them.
export const projectHealth = pgEnum("project_health", [
  "on_track",
  "at_risk",
  "off_track",
]);

// Project updates: short status notes with a health marker, newest pinned.
// Composite FK mirrors issue's D12 pattern — a row can never reference a
// project across the tenancy boundary. authorId is set-null on user
// deletion: the update is the project's history, not the author's.
export const projectUpdate = pgTable(
  "project_update",
  {
    id: text("id").primaryKey(),
    organizationId: text("organization_id").notNull(),
    projectId: text("project_id").notNull(),
    authorId: text("author_id").references(() => user.id, {
      onDelete: "set null",
    }),
    health: projectHealth("health").notNull(),
    body: text("body").notNull(),
    createdAt: timestamp("created_at").defaultNow().notNull(),
  },
  (table) => [
    foreignKey({
      columns: [table.organizationId, table.projectId],
      foreignColumns: [project.organizationId, project.id],
      name: "project_update_project_org_fk",
    }).onDelete("cascade"),
    // Project history and dashboard latest-health reads are always scoped
    // by project inside a workspace, newest first. Postgres can scan this
    // ascending index backward for the descending ordering those reads use.
    index("project_update_org_project_created_idx").on(
      table.organizationId,
      table.projectId,
      table.createdAt,
    ),
  ],
);
