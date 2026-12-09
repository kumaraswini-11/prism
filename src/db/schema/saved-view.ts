import { pgTable, text, timestamp } from "drizzle-orm/pg-core";

import { organization, team, user } from "./auth";

// A saved view is a named bookmark of URL filter state — the query string
// IS the canonical form (spec 004 Movement 1: the URL owns filter truth),
// so it is stored verbatim rather than as shape-coupled JSON. Workspace-
// shared by v1 decision: no ownership matrix, anyone in the team may use
// what anyone saved.
export const savedView = pgTable("saved_view", {
  id: text("id").primaryKey(),
  organizationId: text("organization_id")
    .notNull()
    .references(() => organization.id, { onDelete: "cascade" }),
  teamId: text("team_id")
    .notNull()
    .references(() => team.id, { onDelete: "cascade" }),
  creatorId: text("creator_id").references(() => user.id, {
    onDelete: "set null",
  }),
  name: text("name").notNull(),
  query: text("query").notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});
