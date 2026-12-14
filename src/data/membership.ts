import "server-only";

import { and, eq } from "drizzle-orm";

import { DomainValidationError } from "@/data/errors";
import { db } from "@/db";
import { member } from "@/db/schema";

// Membership-gated foreign references (assignees, project leads) are user
// ids at the database level, so the tenant boundary cannot be represented
// by the FK alone. Validate it at the domain write boundary — freshly,
// never through picker caches.
export async function assertUserIsWorkspaceMember(
  organizationId: string,
  userId: string | null | undefined,
  message: string,
) {
  if (!userId) {
    return;
  }
  const rows = await db
    .select({ id: member.id })
    .from(member)
    .where(
      and(eq(member.organizationId, organizationId), eq(member.userId, userId)),
    )
    .limit(1);
  if (!rows[0]) {
    throw new DomainValidationError(message);
  }
}
