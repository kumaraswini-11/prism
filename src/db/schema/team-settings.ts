import { sql } from "drizzle-orm";
import {
  boolean,
  check,
  integer,
  pgTable,
  text,
  timestamp,
  unique,
} from "drizzle-orm/pg-core";

import { organization, team } from "./auth";

// 1:1 with the plugin's team row — our domain half of team identity. Lives
// outside the generated auth schema because the composite
// unique(organization_id, key) cannot be expressed through the plugin's
// additionalFields, and because this row anchors the composite foreign keys
// that make tenancy database-enforced. It is also the team's issue counter:
// one row, one lock target for numbering.
export const teamSettings = pgTable(
  "team_settings",
  {
    teamId: text("team_id")
      .primaryKey()
      .references(() => team.id, { onDelete: "cascade" }),
    organizationId: text("organization_id")
      .notNull()
      .references(() => organization.id, { onDelete: "cascade" }),
    // Renamed freely without touching history: ENG-123 identifiers are
    // computed from this key at read time, never stored.
    key: text("key").notNull(),
    lastIssueNumber: integer("last_issue_number").notNull().default(0),
    // Cycle configuration (spec 005). Null cadence = cycles not configured
    // for this team — completion is honestly blocked rather than guessing.
    cycleCadenceWeeks: integer("cycle_cadence_weeks"),
    cycleAutoCreate: boolean("cycle_auto_create").notNull().default(false),
    // Same lock-target pattern as the issue counter: one row, one batch
    // increment, no separate counter table.
    lastCycleNumber: integer("last_cycle_number").notNull().default(0),
    // Visual identity (lib/entity-icon.ts vocabulary): a curated lucide icon
    // name plus a palette key. Both nullable — entities created before the
    // feature or without a choice render the initial-letter fallback tile.
    icon: text("icon"),
    color: text("color"),
    // Archive is domain-owned: the plugin's team row has no lifecycle state.
    // Null means active; a timestamp means the team leaves navigation and
    // pickers while its issues and history remain intact.
    archivedAt: timestamp("archived_at"),
    createdAt: timestamp("created_at").defaultNow().notNull(),
    updatedAt: timestamp("updated_at")
      .defaultNow()
      .$onUpdate(() => new Date())
      .notNull(),
  },
  (table) => [
    // Keys are unique within a workspace, never globally — two workspaces
    // must both be able to own ENG.
    unique("team_settings_org_key_unique").on(table.organizationId, table.key),
    // Composite FK target for issue (organization_id, team_id).
    unique("team_settings_org_team_unique").on(
      table.organizationId,
      table.teamId,
    ),
    // 1–7 chars, uppercase, leading letter — matches the derivation in
    // features/team/team-key.ts.
    check(
      "team_settings_key_format",
      sql`${table.key} ~ '^[A-Z][A-Z0-9]{0,6}$'`,
    ),
  ],
);
