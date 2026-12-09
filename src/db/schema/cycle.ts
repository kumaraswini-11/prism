import { sql } from "drizzle-orm";
import {
  check,
  date,
  foreignKey,
  index,
  integer,
  pgEnum,
  pgTable,
  text,
  timestamp,
  unique,
  uniqueIndex,
} from "drizzle-orm/pg-core";

import { organization } from "./auth";
import { teamSettings } from "./team-settings";

// Cycle status transitions are write-path only, ever (spec 005): upcoming →
// active → completed, both through explicit user action. Nothing clock-driven
// reads or mutates this column — an overdue active cycle is display logic,
// not a state.
export const cycleStatus = pgEnum("cycle_status", [
  "upcoming",
  "active",
  "completed",
]);

// Dates, never datetimes — by design (spec 005). v1 rollover is user-
// triggered, so no timezone conversion ever enters the arithmetic; storing
// datetimes would invite exactly the conversion bugs this avoids.
export const cycle = pgTable(
  "cycle",
  {
    id: text("id").primaryKey(),
    organizationId: text("organization_id")
      .notNull()
      .references(() => organization.id, { onDelete: "cascade" }),
    // No plain FK on team_id — the composite below is strictly stronger
    // (same discipline as issue).
    teamId: text("team_id").notNull(),
    // Scoped to the team, never globally sequential — same batch-counter
    // pattern as issue numbering, locked on team_settings.
    number: integer("number").notNull(),
    // Optional custom label ("Sprint") — display falls back to the number.
    name: text("name"),
    startsOn: date("starts_on", { mode: "string" }).notNull(),
    endsOn: date("ends_on", { mode: "string" }).notNull(),
    status: cycleStatus("status").notNull().default("upcoming"),
    createdAt: timestamp("created_at").defaultNow().notNull(),
    updatedAt: timestamp("updated_at")
      .defaultNow()
      .$onUpdate(() => new Date())
      .notNull(),
  },
  (table) => [
    unique("cycle_team_number_unique").on(table.teamId, table.number),
    // Composite FK target — issue.cycle_id references (team_id, id) so a
    // cycle can never hold issues from another team, enforced by the
    // database rather than the application.
    unique("cycle_team_id_unique").on(table.teamId, table.id),
    foreignKey({
      columns: [table.organizationId, table.teamId],
      foreignColumns: [teamSettings.organizationId, teamSettings.teamId],
    }),
    check("cycle_date_order", sql`${table.startsOn} < ${table.endsOn}`),
    // One active cycle per team — database-enforced, not write-path-best-
    // effort. Concurrent activations race on this index and exactly one
    // wins, which is what makes the invariant probe meaningful.
    uniqueIndex("cycle_one_active_per_team")
      .on(table.teamId)
      .where(sql`${table.status} = 'active'`),
    index("cycle_org_team_status_idx").on(
      table.organizationId,
      table.teamId,
      table.status,
    ),
  ],
);
