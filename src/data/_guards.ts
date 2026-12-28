import "server-only";

import { and, eq } from "drizzle-orm";

import { DomainValidationError } from "@/data/errors";
import { db } from "@/db";
import { project, teamSettings } from "@/db/schema";
import { hexColorSchema } from "@/lib/validation";

// Shared DAL guards & Postgres error helpers — single source of truth for
// domain write modules so checks and error mapping never drift.

export function isPgErrorCode(error: unknown, code: string): boolean {
  if (typeof error !== "object" || error === null) return false;
  const direct = (error as { code?: unknown }).code;
  if (direct === code) return true;
  const cause = (error as { cause?: { code?: unknown } }).cause;
  return cause?.code === code;
}

export function isUniqueViolation(error: unknown): boolean {
  return isPgErrorCode(error, "23505");
}

export function isForeignKeyViolation(error: unknown): boolean {
  return isPgErrorCode(error, "23503");
}

export function validateNameAndColor(
  name: string,
  color: string,
  missingNameMessage: string,
): { name: string; color: string } {
  const trimmed = name.trim();
  if (!trimmed) {
    throw new DomainValidationError(missingNameMessage);
  }
  if (!hexColorSchema.safeParse(color).success) {
    throw new DomainValidationError("Choose a valid hex color.");
  }
  return { name: trimmed, color: color.toUpperCase() };
}

export async function assertTeamInWorkspace(
  organizationId: string,
  teamId: string,
  options?: { allowArchived?: boolean },
) {
  const rows = await db
    .select({
      teamId: teamSettings.teamId,
      key: teamSettings.key,
      archivedAt: teamSettings.archivedAt,
    })
    .from(teamSettings)
    .where(
      and(
        eq(teamSettings.organizationId, organizationId),
        eq(teamSettings.teamId, teamId),
      ),
    )
    .limit(1);
  const row = rows[0];
  if (!row) {
    throw new DomainValidationError(
      "That team does not belong to this workspace.",
    );
  }
  if (!options?.allowArchived && row.archivedAt) {
    throw new DomainValidationError(
      "That team is archived. Unarchive it before creating new work there.",
    );
  }
  return row;
}

// Shared windowing helper: queries fetch `limit + 1` rows so callers can
// disclose truncation honestly without running an extra COUNT(*) query.
export function sliceWindow<T>(
  rows: T[],
  limit: number,
): { items: T[]; hasMore: boolean } {
  return {
    items: rows.slice(0, limit),
    hasMore: rows.length > limit,
  };
}

export async function assertProjectInWorkspace(
  organizationId: string,
  projectId: string | null | undefined,
) {
  if (!projectId) {
    return;
  }
  const rows = await db
    .select({ id: project.id })
    .from(project)
    .where(
      and(
        eq(project.organizationId, organizationId),
        eq(project.id, projectId),
      ),
    )
    .limit(1);
  if (!rows[0]) {
    throw new DomainValidationError(
      "That project does not belong to this workspace.",
    );
  }
}
