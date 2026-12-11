import "server-only";

import { count, eq } from "drizzle-orm";
import { cache } from "react";

import { db } from "@/db";
import { issueLabel, label } from "@/db/schema";

// All labels visible in a workspace — workspace labels plus every team's
// labels. The picker narrows by context (workspace labels or the issue's
// team); the invariant is enforced at write time, not hidden at read time.
// This remains the cheap picker read: management-only metadata such as usage
// counts is deliberately composed separately below rather than paid for by
// every issue form and detail page.
export const getWorkspaceLabels = cache(async (organizationId: string) => {
  return db
    .select({
      id: label.id,
      name: label.name,
      color: label.color,
      teamId: label.teamId,
    })
    .from(label)
    .where(eq(label.organizationId, organizationId))
    .orderBy(label.name);
});

// Label administration needs impact information before edit/delete decisions.
// Counts are aggregated only for the settings read, then merged onto the
// canonical label rows so pickers never inherit management-specific cost.
export const getWorkspaceLabelsWithUsage = cache(
  async (organizationId: string) => {
    const [labels, usageRows] = await Promise.all([
      getWorkspaceLabels(organizationId),
      db
        .select({
          labelId: issueLabel.labelId,
          usageCount: count(issueLabel.issueId),
        })
        .from(issueLabel)
        .where(eq(issueLabel.organizationId, organizationId))
        .groupBy(issueLabel.labelId),
    ]);
    const usageByLabel = new Map(
      usageRows.map((row) => [row.labelId, row.usageCount]),
    );
    return labels.map((row) => ({
      ...row,
      usageCount: usageByLabel.get(row.id) ?? 0,
    }));
  },
);
