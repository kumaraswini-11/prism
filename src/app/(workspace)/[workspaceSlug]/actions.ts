"use server";

import { searchIssues } from "@/data/issue";
import { requireWorkspaceAccess } from "@/data/workspace";
import { searchIssuesQuerySchema } from "@/features/issue/schemas";

// Palette search — thin by rule: validate, authorize, delegate, return.
// The data layer owns the query shape; this exists because client components
// may only reach the DAL through an action boundary.
export async function searchWorkspaceIssuesAction(slug: string, query: string) {
  const parsed = searchIssuesQuerySchema.safeParse(query);
  if (!parsed.success || !parsed.data) {
    return [];
  }
  const workspace = await requireWorkspaceAccess(slug);
  const rows = await searchIssues(workspace.id, parsed.data);
  return rows.map((row) => ({
    id: row.id,
    title: row.title,
    teamKey: row.teamKey,
    number: row.number,
    stateCategory: row.stateCategory,
    stateColor: row.stateColor,
    priority: row.priority,
  }));
}
