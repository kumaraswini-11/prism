"use server";

import { searchIssues } from "@/data/issue";
import { requireWorkspaceAccess } from "@/data/workspace";

// Palette search — thin by rule: authorize, delegate, return. The data
// layer owns the query shape; this exists because client components may
// only reach the DAL through an action boundary.
export async function searchWorkspaceIssuesAction(slug: string, query: string) {
  const workspace = await requireWorkspaceAccess(slug);
  const rows = await searchIssues(workspace.id, query);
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
