import "server-only";

import { and, asc, eq } from "drizzle-orm";
import { cache } from "react";

import { assertTeamInWorkspace } from "@/data/_guards";
import { auditEventInsert } from "@/data/audit";
import { DomainValidationError } from "@/data/errors";
import { db } from "@/db";
import { savedView } from "@/db/schema";

// Team-scoped reads need no organization filter beyond anchoring — but the
// writes verify org ownership because the org+team pair is the tenancy
// boundary, and cross-tenant probes are a spec gate.
export const getTeamViews = cache(
  async (organizationId: string, teamId: string) => {
    return db
      .select()
      .from(savedView)
      .where(
        and(
          eq(savedView.organizationId, organizationId),
          eq(savedView.teamId, teamId),
        ),
      )
      .orderBy(asc(savedView.createdAt));
  },
);

export async function createSavedView({
  organizationId,
  teamId,
  actorId,
  name,
  query,
}: {
  organizationId: string;
  teamId: string;
  actorId: string;
  name: string;
  query: string;
}) {
  await assertTeamInWorkspace(organizationId, teamId, { allowArchived: true });
  const id = crypto.randomUUID();
  await db.batch([
    db.insert(savedView).values({
      id,
      organizationId,
      teamId,
      creatorId: actorId,
      name,
      query,
    }),
    auditEventInsert({
      organizationId,
      actorId,
      action: "saved_view.created",
      entityType: "saved_view",
      entityId: id,
      metadata: { name, teamId },
    }),
  ]);
  return { id };
}

export async function deleteSavedView({
  organizationId,
  actorId,
  viewId,
}: {
  organizationId: string;
  actorId: string;
  viewId: string;
}) {
  const [view] = await db
    .select()
    .from(savedView)
    .where(
      and(
        eq(savedView.id, viewId),
        eq(savedView.organizationId, organizationId),
      ),
    );
  if (!view) {
    throw new DomainValidationError("View not found in this workspace.");
  }
  await db.batch([
    db
      .delete(savedView)
      .where(
        and(
          eq(savedView.id, viewId),
          eq(savedView.organizationId, organizationId),
        ),
      ),
    auditEventInsert({
      organizationId,
      actorId,
      action: "saved_view.deleted",
      entityType: "saved_view",
      entityId: viewId,
      metadata: { name: view.name, teamId: view.teamId },
    }),
  ]);
}
