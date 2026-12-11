import { sql } from "drizzle-orm";
import {
  boolean,
  integer,
  pgEnum,
  pgTable,
  text,
  timestamp,
  unique,
  uniqueIndex,
} from "drizzle-orm/pg-core";

import { WORKFLOW_CATEGORY_VALUES } from "@/lib/workflow-categories";

import { organization, team } from "./auth";

// Six fixed categories, closed set — behavior (completion, progress, the
// started/completed/canceled timestamps) keys off the category, never the
// name, so teams can rename and recolor freely when customization lands.
export const workflowStateCategory = pgEnum(
  "workflow_state_category",
  WORKFLOW_CATEGORY_VALUES,
);

export const workflowState = pgTable(
  "workflow_state",
  {
    id: text("id").primaryKey(),
    organizationId: text("organization_id")
      .notNull()
      .references(() => organization.id, { onDelete: "cascade" }),
    teamId: text("team_id")
      .notNull()
      .references(() => team.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    color: text("color").notNull(),
    category: workflowStateCategory("category").notNull(),
    // Order within the category, not globally — states render grouped by
    // category, sorted inside each group.
    position: integer("position").notNull(),
    isDefault: boolean("is_default").notNull().default(false),
    createdAt: timestamp("created_at").defaultNow().notNull(),
    updatedAt: timestamp("updated_at")
      .defaultNow()
      .$onUpdate(() => new Date())
      .notNull(),
  },
  (table) => [
    // Composite FK target for issue (team_id, state_id).
    unique("workflow_state_team_id_unique").on(table.teamId, table.id),
    // Case-insensitive name uniqueness per team — an expression, so an index
    // rather than a constraint.
    uniqueIndex("workflow_state_team_name_unique").on(
      table.teamId,
      sql`lower(${table.name})`,
    ),
    // At most one default per team; bootstrap seeds exactly one (Backlog).
    uniqueIndex("workflow_state_one_default_unique")
      .on(table.teamId)
      .where(sql`${table.isDefault}`),
  ],
);
