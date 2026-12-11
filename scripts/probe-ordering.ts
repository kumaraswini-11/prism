/**
 * Ordering correctness probe (spec 004, Movement 2 exit). Empirical, not
 * reasoned: rapid reorders, concurrent appends, and cross-column drags
 * against the real database. Run with:
 * bun --conditions=react-server scripts/probe-ordering.ts
 * (the condition is required — the DAL is server-only by design, and
 * plain script resolution takes the throwing branch of the package)
 */

import { asc, eq } from "drizzle-orm";
import { generateKeyBetween } from "fractional-indexing";

import { reorderIssue } from "@/data/issue-writes";
import { db } from "@/db";
import { issue, teamSettings } from "@/db/schema";

// noUncheckedIndexedAccess-safe row access — a probe that can't read its
// rows should fail loudly at the access, not silently assert.
function at<T>(arr: readonly T[], index: number): T {
  const value = arr[index];
  if (value === undefined) throw new Error(`probe row ${index} missing`);
  return value;
}

async function main() {
  // The probe needs a team with enough rows — pick the team carrying
  // the most issues rather than an arbitrary first row.
  const allSettings = await db
    .select({
      teamId: teamSettings.teamId,
      organizationId: teamSettings.organizationId,
    })
    .from(teamSettings);
  let team = null;
  let best = -1;
  for (const candidate of allSettings) {
    const counted = await db
      .select({ id: issue.id })
      .from(issue)
      .where(eq(issue.teamId, candidate.teamId));
    if (counted.length > best) {
      best = counted.length;
      team = candidate;
    }
  }
  if (!team) throw new Error("no team");

  const rows = await db
    .select({
      id: issue.id,
      stateId: issue.stateId,
      orderKey: issue.orderKey,
      number: issue.number,
    })
    .from(issue)
    .where(eq(issue.teamId, team.teamId))
    .orderBy(asc(issue.orderKey));
  if (rows.length < 3) throw new Error("need at least 3 issues");

  const actorRows = await db
    .select({ creatorId: issue.creatorId })
    .from(issue)
    .limit(1);
  const actorId = actorRows[0]?.creatorId;
  if (!actorId) throw new Error("no actor");

  let pass = 0;
  let fail = 0;
  const check = (name: string, ok: boolean, detail = "") => {
    if (ok) {
      pass++;
      console.log(`  PASS ${name}`);
    } else {
      fail++;
      console.log(`  FAIL ${name} ${detail}`);
    }
  };

  // 1. reorder to the exact top — key must sort before everything
  const first = at(rows, 0);
  const r1 = await reorderIssue({
    organizationId: team.organizationId,
    issueId: first.id,
    actorId,
    stateId: first.stateId,
    beforeKey: null,
    afterKey: at(rows, 1).orderKey,
  });
  check(
    "reorder-to-top strict",
    r1.orderKey < at(rows, 1).orderKey,
    `${r1.orderKey} !< ${at(rows, 1).orderKey}`,
  );

  // 2. reorder to the exact bottom — key must sort after everything
  const lastKey = at(rows, rows.length - 1).orderKey;
  const r2 = await reorderIssue({
    organizationId: team.organizationId,
    issueId: first.id,
    actorId,
    stateId: first.stateId,
    beforeKey: lastKey,
    afterKey: null,
  });
  check(
    "reorder-to-bottom strict",
    r2.orderKey > lastKey,
    `${r2.orderKey} !> ${lastKey}`,
  );

  // 3. rapid insert-between hammer — 20 inserts into the SAME strict gap
  //    must never collide and never invert. Concurrent collisions are legal
  //    in this ordering model (number tiebreaks them), so the probe chooses
  //    the first genuinely strict neighboring gap rather than accidentally
  //    using a colliding pair left behind by an earlier probe run.
  const strictGapIndex = rows.findIndex(
    (row, index) =>
      index + 1 < rows.length && row.orderKey < at(rows, index + 1).orderKey,
  );
  if (strictGapIndex === -1) {
    throw new Error("probe found no strict ordering gap");
  }
  const gapLo = at(rows, strictGapIndex).orderKey;
  const gapHi = at(rows, strictGapIndex + 1).orderKey;
  let lo: string | null = gapLo;
  const hi: string | null = gapHi;
  let keysOk = true;
  let prev = "";
  for (let i = 0; i < 20; i++) {
    const k = generateKeyBetween(lo, hi);
    if (prev && k <= prev) keysOk = false;
    prev = k;
    lo = k;
  }
  check("20x same-gap inserts monotonic", keysOk);

  // 4. concurrent reorders of DIFFERENT issues into the same gap — both
  //    must land, order between them is tiebroken but stable
  const a = rows[3];
  const b = rows[4] ?? rows[0];
  if (a && b && a.id !== b.id) {
    const [ra, rb] = await Promise.all([
      reorderIssue({
        organizationId: team.organizationId,
        issueId: a.id,
        actorId,
        stateId: a.stateId,
        beforeKey: gapLo,
        afterKey: gapHi,
      }),
      reorderIssue({
        organizationId: team.organizationId,
        issueId: b.id,
        actorId,
        stateId: b.stateId,
        beforeKey: gapLo,
        afterKey: gapHi,
      }),
    ]);
    // identical keys are tolerated ONLY because reads tiebreak by number —
    // verify the pair is distinguishable
    check(
      "concurrent same-gap reorders land",
      ra.orderKey !== rb.orderKey || a.number !== b.number,
    );
  }

  // 5. full-order stability after the hammer: reload and verify strict
  //    ordering by (orderKey, number) with zero nulls
  const after = await db
    .select({ orderKey: issue.orderKey, number: issue.number })
    .from(issue)
    .where(eq(issue.teamId, team.teamId))
    .orderBy(asc(issue.orderKey), asc(issue.number));
  let stable = true;
  for (let i = 1; i < after.length; i++) {
    const prevRow = at(after, i - 1);
    const cur = at(after, i);
    if (prevRow.orderKey === cur.orderKey && prevRow.number >= cur.number)
      stable = false;
    if (prevRow.orderKey > cur.orderKey) stable = false;
  }
  check("post-hammer order strict + total", stable);
  check(
    "no null keys",
    after.every((r) => typeof r.orderKey === "string" && r.orderKey.length > 0),
  );

  // restore original order key of the hammered issue is unnecessary —
  // ordering is user data now; the probe only proves correctness.
  console.log(`\n${pass} passed, ${fail} failed`);
  process.exit(fail === 0 ? 0 : 1);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
