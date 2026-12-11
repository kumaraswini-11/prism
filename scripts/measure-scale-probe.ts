/**
 * Scale probe measurement — times the exact windowed read the issues page
 * uses, against the seeded Scale Probe team. Pairs with browser-side
 * measurement (DOM counts, long tasks) for the full picture.
 *
 * Run with:
 * NODE_ENV=development bun --conditions=react-server scripts/measure-scale-probe.ts
 * (the condition is required — the DAL is server-only by design)
 */

import { eq, sql } from "drizzle-orm";

import { getTeamIssues } from "@/data/issue";
import { db } from "@/db";
import { issue, team } from "@/db/schema";

async function timeIt<T>(labelText: string, fn: () => Promise<T>): Promise<T> {
  const start = performance.now();
  const result = await fn();
  const ms = performance.now() - start;
  console.log(`  ${labelText}: ${ms.toFixed(1)}ms`);
  return result;
}

async function main() {
  const probeTeam = (
    await db.select().from(team).where(eq(team.name, "Scale Probe")).limit(1)
  )[0];
  if (!probeTeam) throw new Error("Run seed-scale-probe.ts first.");
  const organizationId = probeTeam.organizationId;

  const countRows = await db
    .select({ n: sql<number>`count(*)` })
    .from(issue)
    .where(eq(issue.teamId, probeTeam.id));
  const countRow = countRows[0];
  console.log(`Scale probe measurement — ${countRow?.n ?? 0} issues in team`);

  // Warmup — first query pays connection/plan costs that production
  // amortizes; measure warm, report honestly.
  await db.select({ n: sql<number>`count(*)` }).from(issue);

  for (const windowSize of [50, 250]) {
    for (let run = 1; run <= 3; run++) {
      const result = await timeIt(
        `windowed team read ${windowSize}/state (run ${run})`,
        () =>
          getTeamIssues(organizationId, probeTeam.id, undefined, windowSize),
      );
      if (run === 1) {
        const json = JSON.stringify(result.items);
        console.log(
          `  rows: ${result.items.length}/${result.totalCount}, hidden: ${result.hiddenCount}, serialized payload: ${(json.length / 1024).toFixed(0)}kb`,
        );
      }
    }
  }

  console.log("\nNote: db timing is the floor, not the wall — the remaining");
  console.log("wall is client rendering. Browser measurements decide the UX.");
  process.exit(0);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
