import { sql } from "drizzle-orm";
import {
  pgTable,
  text,
  timestamp,
  unique,
  uniqueIndex,
} from "drizzle-orm/pg-core";

import { organization, team } from "./auth";

// Workspace labels (team_id null) and team labels share one table, Linear's
// model. The seeded Bug/Feature/Improvement workspace labels are what
// replaces an issue "type" field — a type is single-valued and closed;
// labels are neither.
export const label = pgTable(
  "label",
  {
    id: text("id").primaryKey(),
    organizationId: text("organization_id")
      .notNull()
      .references(() => organization.id, { onDelete: "cascade" }),
    teamId: text("team_id").references(() => team.id, {
      onDelete: "cascade",
    }),
    name: text("name").notNull(),
    color: text("color").notNull(),
    createdAt: timestamp("created_at").defaultNow().notNull(),
  },
  (table) => [
    // Composite FK target for issue_label (organization_id, label_id).
    unique("label_org_id_unique").on(table.organizationId, table.id),
    // Case-insensitive uniqueness, split by scope: a team label may share a
    // workspace label's name, and two teams may share a name — NULL team_id
    // values would never conflict under one constraint, hence two partial
    // expression indexes instead (nullsNotDistinct is not expressible in
    // drizzle 0.45).
    uniqueIndex("label_workspace_name_unique")
      .on(table.organizationId, sql`lower(${table.name})`)
      .where(sql`${table.teamId} is null`),
    uniqueIndex("label_team_name_unique")
      .on(table.teamId, sql`lower(${table.name})`)
      .where(sql`${table.teamId} is not null`),
  ],
);
