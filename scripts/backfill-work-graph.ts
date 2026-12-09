/**
 * Backfill for migration 0002 — idempotent repair pass over existing rows.
 *
 * Teams and workspaces created before the bootstrap hooks existed have no
 * team_settings row, no workflow states, and no workspace labels. The same
 * pure builders that power the runtime hooks run here, so there is exactly
 * one implementation of what a team's domain half looks like — the hooks
 * and this script cannot drift apart. Because the builders are idempotent,
 * the script is safe to re-run and doubles as the orphan-team repair tool
 * for teams whose bootstrap hook failed mid-flight.
 *
 * Run with: bun scripts/backfill-work-graph.ts
 */

import { db } from "@/db";
import { organization, team, teamSettings } from "@/db/schema";
import { bootstrapTeamGraph, seedWorkspaceLabels } from "@/db/seed";

async function main() {
  console.log("Backfilling work graph…");

  const teams = await db
    .select({
      id: team.id,
      name: team.name,
      organizationId: team.organizationId,
    })
    .from(team);
  const settings = await db
    .select({ teamId: teamSettings.teamId })
    .from(teamSettings);
  const covered = new Set(settings.map((row) => row.teamId));

  let bootstrapped = 0;
  const failures: Array<{ team: string; error: unknown }> = [];
  for (const row of teams) {
    if (covered.has(row.id)) {
      continue;
    }
    try {
      const { key } = await bootstrapTeamGraph(row);
      console.log(`  team "${row.name}" → key ${key}`);
      bootstrapped++;
    } catch (error) {
      failures.push({ team: row.name, error });
      console.error(`  team "${row.name}" — bootstrap failed`, error);
    }
  }

  const orgs = await db
    .select({ id: organization.id, name: organization.name })
    .from(organization);
  for (const org of orgs) {
    await seedWorkspaceLabels(org.id);
  }

  console.log(
    `Done. ${bootstrapped} team(s) bootstrapped, ${teams.length - bootstrapped - failures.length} already covered, ${orgs.length} workspace(s) label-seeded.`,
  );
  if (failures.length > 0) {
    console.error(`${failures.length} team(s) failed — see above.`);
    process.exitCode = 1;
  }
}

main().catch((error) => {
  console.error("Backfill failed", error);
  process.exitCode = 1;
});
