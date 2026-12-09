/**
 * Backfill for migration 0003 — initial fractional order keys.
 *
 * Every existing issue gets a key within its team, spaced by creation
 * order (the only honest initial order — it's the order the list already
 * shows). generateNKeysBetween produces evenly spaced keys in one pass,
 * which is exactly what a bulk insert is for. Idempotent: rows that
 * already carry a key are skipped, so the script is safe to re-run after
 * a partial failure. Runs BEFORE the NOT NULL lands.
 *
 * Run with: bun scripts/backfill-order-keys.ts
 */

import { and, asc, eq, isNull } from "drizzle-orm";
import { generateNKeysBetween } from "fractional-indexing";

import { db } from "@/db";
import { issue } from "@/db/schema";

async function main() {
  console.log("Backfilling order keys…");

  const teams = await db
    .selectDistinct({ teamId: issue.teamId })
    .from(issue)
    .where(isNull(issue.orderKey));

  let updated = 0;
  for (const { teamId } of teams) {
    const rows = await db
      .select({ id: issue.id })
      .from(issue)
      .where(and(eq(issue.teamId, teamId), isNull(issue.orderKey)))
      .orderBy(asc(issue.createdAt), asc(issue.number));

    if (rows.length === 0) {
      continue;
    }

    // null..null spans the whole keyspace — evenly spaced keys for the
    // full batch in one call, shortest possible lengths.
    const keys = generateNKeysBetween(null, null, rows.length);

    // neon-http has no interactive transactions — batch is the atomic
    // primitive (one round trip, all-or-nothing), same as the write path.
    const statements = rows.map((row, index) =>
      db
        .update(issue)
        .set({ orderKey: keys[index] })
        .where(eq(issue.id, row.id)),
    );
    await db.batch(
      statements as [(typeof statements)[0], ...(typeof statements)[0][]],
    );
    updated += rows.length;
    console.log(`  team ${teamId}: ${rows.length} keys`);
  }

  const remaining = await db
    .select({ id: issue.id })
    .from(issue)
    .where(isNull(issue.orderKey))
    .limit(1);

  console.log(
    remaining.length === 0
      ? `Done — ${updated} rows keyed, none remaining.`
      : `WARNING — ${updated} rows keyed but unordered rows remain.`,
  );
  process.exit(remaining.length === 0 ? 0 : 1);
}

main().catch((error) => {
  console.error("Backfill failed:", error);
  process.exit(1);
});
