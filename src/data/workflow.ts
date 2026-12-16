import "server-only";

import { eq } from "drizzle-orm";
import { cache } from "react";

import { db } from "@/db";
import { workflowState } from "@/db/schema";
import { WORKFLOW_CATEGORY_ORDER } from "@/lib/workflow-categories";

// Display order of the fixed categories — the enum order is the pipeline
// order, and sorting here rather than in SQL keeps the rank legible. States
// group by category and order by position inside each group (D2).
export const CATEGORY_ORDER = WORKFLOW_CATEGORY_ORDER;

export type WorkflowState = typeof workflowState.$inferSelect;

export function sortWorkflowStates<
  T extends { category: string; position: number; name: string },
>(states: T[]): T[] {
  return [...states].sort((a, b) => {
    const categoryDiff =
      CATEGORY_ORDER.indexOf(
        a.category as import("@/lib/workflow-categories").WorkflowCategory,
      ) -
      CATEGORY_ORDER.indexOf(
        b.category as import("@/lib/workflow-categories").WorkflowCategory,
      );
    if (categoryDiff !== 0) {
      return categoryDiff;
    }
    if (a.position !== b.position) {
      return a.position - b.position;
    }
    return a.name.localeCompare(b.name);
  });
}

// A team's full workflow, sorted for display. Team-scoped reads need no
// organization filter — the workflow_state row's teamId already anchors it,
// and callers resolve the team inside an authorized workspace first.
export const getTeamWorkflowStates = cache(async (teamId: string) => {
  const rows = await db
    .select()
    .from(workflowState)
    .where(eq(workflowState.teamId, teamId));
  return sortWorkflowStates(rows);
});

// Every team's workflow in one workspace-scoped read — the create-issue
// dialog's state picker needs all of them at once (the choice implies the
// team), and one indexed query beats a per-team fan-out at any team count.
export const getWorkspaceWorkflowStates = cache(
  async (organizationId: string) => {
    const rows = await db
      .select()
      .from(workflowState)
      .where(eq(workflowState.organizationId, organizationId));
    return sortWorkflowStates(rows);
  },
);

// The team's default state — exactly one exists by the partial unique
// index. New issues land here when no explicit state is chosen.
export async function getDefaultWorkflowState(teamId: string) {
  const states = await getTeamWorkflowStates(teamId);
  return states.find((state) => state.isDefault) ?? null;
}
