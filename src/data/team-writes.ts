import "server-only";

import { and, eq, ne } from "drizzle-orm";

import { auditEventInsert } from "@/data/audit";
import { DomainValidationError } from "@/data/errors";
import { db } from "@/db";
import { teamSettings } from "@/db/schema";
import { TEAM_CADENCE_WEEKS } from "@/lib/team-settings";

async function getTeamSettingsRow(organizationId: string, teamId: string) {
  const rows = await db
    .select()
    .from(teamSettings)
    .where(
      and(
        eq(teamSettings.organizationId, organizationId),
        eq(teamSettings.teamId, teamId),
      ),
    )
    .limit(1);
  if (!rows[0]) {
    throw new DomainValidationError(
      "That team does not belong to this workspace.",
    );
  }
  return rows[0];
}

function uniqueViolation(error: unknown): boolean {
  return (
    typeof error === "object" &&
    error !== null &&
    (error as { code?: string }).code === "23505"
  );
}

// Key renames are safe by design (D1): ENG-123 is computed at read time,
// never stored. Uniqueness is workspace-scoped and conflicts surface as
// domain errors rather than constraint crashes.
export async function updateTeamKey(input: {
  organizationId: string;
  teamId: string;
  actorId: string;
  key: string;
}) {
  const existing = await getTeamSettingsRow(input.organizationId, input.teamId);
  const key = input.key.trim().toUpperCase();
  if (!/^[A-Z][A-Z0-9]{0,6}$/.test(key)) {
    throw new DomainValidationError(
      "Use 1–7 letters or numbers, starting with a letter.",
    );
  }
  if (key === existing.key) {
    return;
  }
  const conflicts = await db
    .select({ teamId: teamSettings.teamId })
    .from(teamSettings)
    .where(
      and(
        eq(teamSettings.organizationId, input.organizationId),
        eq(teamSettings.key, key),
        ne(teamSettings.teamId, input.teamId),
      ),
    )
    .limit(1);
  if (conflicts[0]) {
    throw new DomainValidationError(
      "Another team in this workspace already uses that key.",
    );
  }
  try {
    await db.batch([
      db
        .update(teamSettings)
        .set({ key })
        .where(eq(teamSettings.teamId, input.teamId)),
      auditEventInsert({
        organizationId: input.organizationId,
        actorId: input.actorId,
        action: "team.key_updated",
        entityType: "team",
        entityId: input.teamId,
        metadata: { from: existing.key, to: key },
      }),
    ]);
  } catch (error) {
    if (uniqueViolation(error)) {
      throw new DomainValidationError(
        "Another team in this workspace already uses that key.",
      );
    }
    throw error;
  }
}

// Visual identity is domain-owned end to end — it lives on the domain half
// precisely so the plugin's team row never has to know about it. No-op when
// nothing changes, so callers can pass the pair unconditionally.
export async function updateTeamVisualIdentity(input: {
  organizationId: string;
  teamId: string;
  actorId: string;
  icon?: string | null;
  color?: string | null;
}) {
  const existing = await getTeamSettingsRow(input.organizationId, input.teamId);
  const icon = input.icon === undefined ? existing.icon : input.icon;
  const color = input.color === undefined ? existing.color : input.color;
  if (icon === existing.icon && color === existing.color) {
    return;
  }
  await db.batch([
    db
      .update(teamSettings)
      .set({ icon, color })
      .where(eq(teamSettings.teamId, input.teamId)),
    auditEventInsert({
      organizationId: input.organizationId,
      actorId: input.actorId,
      action: "team.identity_updated",
      entityType: "team",
      entityId: input.teamId,
      metadata: { icon, color },
    }),
  ]);
}

export async function setTeamArchived(input: {
  organizationId: string;
  teamId: string;
  actorId: string;
  archived: boolean;
}) {
  const existing = await getTeamSettingsRow(input.organizationId, input.teamId);
  if ((existing.archivedAt !== null) === input.archived) {
    return;
  }
  await db.batch([
    db
      .update(teamSettings)
      .set({ archivedAt: input.archived ? new Date() : null })
      .where(eq(teamSettings.teamId, input.teamId)),
    auditEventInsert({
      organizationId: input.organizationId,
      actorId: input.actorId,
      action: input.archived ? "team.archived" : "team.unarchived",
      entityType: "team",
      entityId: input.teamId,
      metadata: {},
    }),
  ]);
}

// Rollover cadence is deliberately the only cycle setting exposed in v1:
// it has real behavior today when completion must create cycle N+1. The
// auto-create flag remains schema-only until ahead-of-time creation exists —
// rendering a switch for it would be dishonest UI.
export async function updateTeamCycleCadence(input: {
  organizationId: string;
  teamId: string;
  actorId: string;
  cadenceWeeks: number | null;
}) {
  await getTeamSettingsRow(input.organizationId, input.teamId);
  if (
    input.cadenceWeeks !== null &&
    !(TEAM_CADENCE_WEEKS as readonly number[]).includes(input.cadenceWeeks)
  ) {
    throw new DomainValidationError(
      "Choose a cadence of one, two, three, or four weeks.",
    );
  }
  await db.batch([
    db
      .update(teamSettings)
      .set({ cycleCadenceWeeks: input.cadenceWeeks })
      .where(eq(teamSettings.teamId, input.teamId)),
    auditEventInsert({
      organizationId: input.organizationId,
      actorId: input.actorId,
      action: "team.cycle_cadence_updated",
      entityType: "team",
      entityId: input.teamId,
      metadata: { cadenceWeeks: input.cadenceWeeks },
    }),
  ]);
}
