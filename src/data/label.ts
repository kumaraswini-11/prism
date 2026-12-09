import "server-only";

import { eq } from "drizzle-orm";
import { cache } from "react";

import { db } from "@/db";
import { label } from "@/db/schema";

// All labels visible in a workspace — workspace labels plus every team's
// labels. The picker narrows by context (workspace labels or the issue's
// team); the invariant is enforced at write time, not hidden at read time.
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
