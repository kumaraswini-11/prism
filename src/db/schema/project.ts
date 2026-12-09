import {
  date,
  pgEnum,
  pgTable,
  text,
  timestamp,
  unique,
} from "drizzle-orm/pg-core";

import { organization, user } from "./auth";

// Linear-style status lifecycle. Paused covers "started but shelved";
// archived is separate and orthogonal — an archive hides the project from
// navigation without rewriting its lifecycle.
export const projectStatus = pgEnum("project_status", [
  "backlog",
  "planned",
  "started",
  "paused",
  "completed",
  "canceled",
]);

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
