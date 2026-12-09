import {
  foreignKey,
  index,
  pgTable,
  text,
  timestamp,
} from "drizzle-orm/pg-core";

import { user } from "./auth";
import { issue } from "./issue";

// Flat comments, plain text (D13). Nullable author with set null: a deleted
// user must not take their comments with them — the timeline is history.
export const comment = pgTable(
  "comment",
  {
    id: text("id").primaryKey(),
    organizationId: text("organization_id").notNull(),
    issueId: text("issue_id").notNull(),
    authorId: text("author_id").references(() => user.id, {
      onDelete: "set null",
    }),
    body: text("body").notNull(),
    createdAt: timestamp("created_at").defaultNow().notNull(),
    updatedAt: timestamp("updated_at")
      .defaultNow()
      .$onUpdate(() => new Date())
      .notNull(),
  },
  (table) => [
    // Composite, cascading: comments die with their issue, and cannot
    // reference an issue in another workspace.
    foreignKey({
      columns: [table.organizationId, table.issueId],
      foreignColumns: [issue.organizationId, issue.id],
    }).onDelete("cascade"),
    index("comment_issue_created_idx").on(table.issueId, table.createdAt),
  ],
);
