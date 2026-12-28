import { sql } from "drizzle-orm";
import {
  check,
  date,
  foreignKey,
  index,
  integer,
  pgEnum,
  pgTable,
  primaryKey,
  text,
  timestamp,
  unique,
} from "drizzle-orm/pg-core";

import { organization, user } from "./auth";
import { cycle } from "./cycle";
import { label } from "./label";
import { project } from "./project";
import { teamSettings } from "./team-settings";
import { workflowState } from "./workflow";

export const issueRelationType = pgEnum("issue_relation_type", [
  "related",
  "blocks",
  "duplicate",
]);

// Tenancy is enforced here by the database, not the application: every
// reference that must stay inside the workspace (or team) is a composite
// foreign key including the scoping column. All composite FKs are NO ACTION
// (the default) — RESTRICT would break workspace deletion, which resolves
// many paths in one statement (probe-verified).
export const issue = pgTable(
  "issue",
  {
    id: text("id").primaryKey(),
    organizationId: text("organization_id")
      .notNull()
      .references(() => organization.id, { onDelete: "cascade" }),
    // No plain FK on team_id — the composite below is strictly stronger.
    teamId: text("team_id").notNull(),
    // Scoped to the team, never globally sequential — ENG-1, ENG-2 …
    number: integer("number").notNull(),
    title: text("title").notNull(),
    // Plain text by design (D13): no HTML ever; markdown stays a compatible
    // future rendering layer because plain text is valid markdown.
    description: text("description"),
    stateId: text("state_id").notNull(),
    // 0 none, 1 urgent, 2 high, 3 medium, 4 low — Linear's scale.
    priority: integer("priority").notNull().default(0),
    // Points on the v1 fixed Fibonacci scale (1, 2, 3, 5, 8) — validated in
    // the action layer, int in the schema so per-team scales can land later.
    estimate: integer("estimate"),
    assigneeId: text("assignee_id").references(() => user.id, {
      onDelete: "set null",
    }),
    creatorId: text("creator_id").references(() => user.id, {
      onDelete: "set null",
    }),
    projectId: text("project_id"),
    cycleId: text("cycle_id"),
    parentId: text("parent_id"),
    // Fractional-index key (rocicorp v4) — one manual order per team,
    // shared by the board and the list. Backfilled in migration 0004.
    orderKey: text("order_key").notNull(),
    dueDate: date("due_date"),
    // Set from the state *category* on transition, never the raw state —
    // and cleared when an issue reopens. Backlog is neither started nor
    // completed, regardless of what a team renames it to.
    startedAt: timestamp("started_at"),
    completedAt: timestamp("completed_at"),
    canceledAt: timestamp("canceled_at"),
    createdAt: timestamp("created_at").defaultNow().notNull(),
    updatedAt: timestamp("updated_at")
      .defaultNow()
      .$onUpdate(() => new Date())
      .notNull(),
  },
  (table) => [
    unique("issue_team_number_unique").on(table.teamId, table.number),
    // Composite FK target — for parent/child, issue_label, issue_relation,
    // comment. This is what lets the database reject cross-workspace
    // references of every kind.
    unique("issue_org_id_unique").on(table.organizationId, table.id),
    // The team must belong to the issue's workspace — enforced via
    // team_settings, whose (organization_id, team_id) is unique. NO ACTION
    // is also team-deletion protection: a team with issues cannot be
    // removed, because this FK has no cascade.
    foreignKey({
      columns: [table.organizationId, table.teamId],
      foreignColumns: [teamSettings.organizationId, teamSettings.teamId],
    }),
    // The state must belong to the issue's team — a workflow state from
    // another team (or workspace) is rejected by the database.
    foreignKey({
      columns: [table.teamId, table.stateId],
      foreignColumns: [workflowState.teamId, workflowState.id],
    }),
    // The project must belong to the issue's workspace. MATCH SIMPLE: a
    // null project_id skips the check entirely.
    foreignKey({
      columns: [table.organizationId, table.projectId],
      foreignColumns: [project.organizationId, project.id],
    }),
    // The cycle must belong to the issue's own team — a cycle from another
    // team is rejected by the database. MATCH SIMPLE: null cycle_id skips
    // the check. NO ACTION — cycle removal in v1 goes through completion,
    // never deletion.
    foreignKey({
      columns: [table.teamId, table.cycleId],
      foreignColumns: [cycle.teamId, cycle.id],
    }),
    // Sub-issues: the parent must be in the same workspace (a different
    // team is allowed, as in Linear). NO ACTION — composite SET NULL would
    // null organization_id too, which is impossible, so deleteIssue
    // detaches children inside its batch instead.
    foreignKey({
      columns: [table.organizationId, table.parentId],
      foreignColumns: [table.organizationId, table.id],
    }),
    check("issue_priority_range", sql`${table.priority} between 0 and 4`),
    // The canonical read shapes: a team's board/list by state, a member's
    // assigned work, a project's contents, a parent's children.
    index("issue_org_team_state_idx").on(
      table.organizationId,
      table.teamId,
      table.stateId,
    ),
    // Covering index for getTeamIssues SQL windowing sort per state.
    index("issue_org_team_state_order_idx").on(
      table.organizationId,
      table.teamId,
      table.stateId,
      table.orderKey,
      table.number,
    ),
    index("issue_org_assignee_idx").on(table.organizationId, table.assigneeId),
    index("issue_org_project_idx").on(table.organizationId, table.projectId),
    index("issue_org_cycle_idx").on(table.organizationId, table.cycleId),
    index("issue_org_parent_idx").on(table.organizationId, table.parentId),
  ],
);

export const issueLabel = pgTable(
  "issue_label",
  {
    organizationId: text("organization_id").notNull(),
    issueId: text("issue_id").notNull(),
    labelId: text("label_id").notNull(),
  },
  (table) => [
    primaryKey({ columns: [table.issueId, table.labelId] }),
    foreignKey({
      columns: [table.organizationId, table.issueId],
      foreignColumns: [issue.organizationId, issue.id],
    }).onDelete("cascade"),
    // Cross-workspace labels are impossible: the label must live in the
    // issue's workspace for this composite to resolve.
    foreignKey({
      columns: [table.organizationId, table.labelId],
      foreignColumns: [label.organizationId, label.id],
    }).onDelete("cascade"),
  ],
);

// Schema-only in v1 (D8): the UI is deferred, but the shape is settled —
// three types, inverses derived at read time ("blocked by" is the reverse
// view of "blocks"), never stored twice.
export const issueRelation = pgTable(
  "issue_relation",
  {
    id: text("id").primaryKey(),
    organizationId: text("organization_id").notNull(),
    issueId: text("issue_id").notNull(),
    relatedIssueId: text("related_issue_id").notNull(),
    type: issueRelationType("type").notNull(),
    createdAt: timestamp("created_at").defaultNow().notNull(),
  },
  (table) => [
    unique("issue_relation_pair_unique").on(
      table.issueId,
      table.relatedIssueId,
      table.type,
    ),
    check(
      "issue_relation_not_self",
      sql`${table.issueId} <> ${table.relatedIssueId}`,
    ),
    foreignKey({
      columns: [table.organizationId, table.issueId],
      foreignColumns: [issue.organizationId, issue.id],
    }).onDelete("cascade"),
    foreignKey({
      columns: [table.organizationId, table.relatedIssueId],
      foreignColumns: [issue.organizationId, issue.id],
    }).onDelete("cascade"),
  ],
);
