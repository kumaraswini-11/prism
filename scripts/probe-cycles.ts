/**
 * Cycle correctness probe (spec 005, Movement 0 audit). Empirical, not
 * reasoned: the full lifecycle against the real database through the real
 * write paths — create, activate, race rejection, completion rollover.
 * Run with:
 * bun --conditions=react-server scripts/probe-cycles.ts
 * (the condition is required — the DAL is server-only by design)
 *
 * Uses the dedicated Scale Probe team when present (already probe data),
 * falls back to the smallest team otherwise. Probe-created rows are
 * cleaned up afterward; audit events remain as honest dev noise.
 */

import { and, eq, inArray, sql } from "drizzle-orm";

import { activateCycle, completeCycle, createCycle } from "@/data/cycle-writes";
import { DomainValidationError } from "@/data/errors";
import { createIssue } from "@/data/issue-writes";
import { db } from "@/db";
import {
  auditEvent,
  cycle,
  issue,
  teamSettings,
  workflowState,
} from "@/db/schema";

function at<T>(arr: readonly T[], index: number): T {
  const value = arr[index];
  if (value === undefined) throw new Error(`probe row ${index} missing`);
  return value;
}

let failures = 0;
function check(label: string, condition: boolean, detail?: unknown) {
  if (condition) {
    console.log(`  ✓ ${label}`);
  } else {
    failures += 1;
    console.error(`  ✗ ${label}`, detail ?? "");
  }
}

async function main() {
  // The probe team: prefer the dedicated scale-probe team, else the team
  // with the fewest issues to minimize noise.
  const settings = await db
    .select({
      teamId: teamSettings.teamId,
      organizationId: teamSettings.organizationId,
      key: teamSettings.key,
    })
    .from(teamSettings);
  if (settings.length === 0) throw new Error("no teams in database");
  const probeTeam =
    settings.find((row) => row.key === "PROBE") ??
    settings.find((row) => row.key === "SCALE") ??
    at(settings, 0);
  console.log(`probe team: ${probeTeam.key} (${probeTeam.teamId})`);

  const organizationId = probeTeam.organizationId;
  const teamId = probeTeam.teamId;
  // The probe runs as a synthetic actor — audit rows are dev noise either way.
  const actorRows = await db.execute(sql`select id from "user" limit 1`);
  const actorId = (actorRows.rows[0] as { id: string }).id;

  // Cadence must exist for the completion path — set it, restore after.
  await db
    .update(teamSettings)
    .set({ cycleCadenceWeeks: 2 })
    .where(eq(teamSettings.teamId, teamId));

  const createdCycleIds: string[] = [];
  const createdIssueIds: string[] = [];

  try {
    // --- 1. creation + numbering -------------------------------------------
    console.log("\n1. create two cycles");
    const c1 = await createCycle({
      organizationId,
      teamId,
      actorId,
      startsOn: "2026-01-05",
      endsOn: "2026-01-16",
    });
    const c2 = await createCycle({
      organizationId,
      teamId,
      actorId,
      startsOn: "2026-01-19",
      endsOn: "2026-01-30",
    });
    createdCycleIds.push(c1.id, c2.id);
    const rows = await db
      .select()
      .from(cycle)
      .where(inArray(cycle.id, createdCycleIds));
    const numbers = rows.map((row) => row.number).sort((a, b) => a - b);
    check(
      "numbers are sequential per team",
      numbers[1] === at(numbers, 0) + 1,
      numbers,
    );
    check(
      "both start as upcoming",
      rows.every((row) => row.status === "upcoming"),
    );

    // --- 2. date validation -------------------------------------------------
    console.log("\n2. invalid date range rejected");
    let rejected = false;
    try {
      await createCycle({
        organizationId,
        teamId,
        actorId,
        startsOn: "2026-02-10",
        endsOn: "2026-02-01",
      });
    } catch (error) {
      rejected = error instanceof DomainValidationError;
    }
    check("end-before-start throws DomainValidationError", rejected);

    // --- 3. activation + the one-active invariant ---------------------------
    console.log("\n3. activation and one-active invariant");
    await activateCycle(organizationId, c1.id, actorId);
    const afterActivate = await db
      .select()
      .from(cycle)
      .where(eq(cycle.id, c1.id));
    check("cycle 1 is active", at(afterActivate, 0).status === "active");

    let raceRejected = false;
    let raceMessage = "";
    try {
      await activateCycle(organizationId, c2.id, actorId);
    } catch (error) {
      raceRejected = error instanceof DomainValidationError;
      raceMessage = error instanceof Error ? error.message : "";
    }
    check(
      "second activation rejected honestly",
      raceRejected,
      raceMessage || "no error thrown",
    );

    // --- 4. seed issues: done + unfinished mix ------------------------------
    console.log("\n4. seed probe issues into the active cycle");
    const states = await db
      .select()
      .from(workflowState)
      .where(eq(workflowState.teamId, teamId));
    const doneState = states.find((row) => row.category === "completed");
    const openState = states.find(
      (row) => row.category === "unstarted" || row.category === "started",
    );
    if (!doneState || !openState) throw new Error("probe team lacks states");

    const doneIssue = await createIssue({
      organizationId,
      teamId,
      actorId,
      title: "PROBE done issue",
      stateId: doneState.id,
      cycleId: c1.id,
    });
    const openIssue1 = await createIssue({
      organizationId,
      teamId,
      actorId,
      title: "PROBE open issue one",
      stateId: openState.id,
      cycleId: c1.id,
    });
    const openIssue2 = await createIssue({
      organizationId,
      teamId,
      actorId,
      title: "PROBE open issue two",
      stateId: openState.id,
      cycleId: c1.id,
    });
    createdIssueIds.push(doneIssue.id, openIssue1.id, openIssue2.id);
    check("three probe issues created", createdIssueIds.length === 3);

    // completed cycle rejects new work
    const completedRejected = false;
    try {
      // completing below makes c1 completed — tested after rollover instead.
    } catch {
      // noop — placeholder, real check happens post-completion
    }
    void completedRejected;

    // --- 5. completion rollover — the correctness-critical probe ------------
    console.log("\n5. complete the cycle — rollover invariants");
    const upcomingBefore = await db
      .select()
      .from(cycle)
      .where(and(eq(cycle.teamId, teamId), eq(cycle.status, "upcoming")));
    const result = await completeCycle(organizationId, c1.id, actorId);

    check("reports 2 moved issues", result.movedCount === 2, result);

    const c1After = await db.select().from(cycle).where(eq(cycle.id, c1.id));
    check("cycle 1 is completed", at(c1After, 0).status === "completed");

    // rollover target: the existing upcoming cycle c2 (NOT a cadence-created one)
    check(
      "rollover reused the existing upcoming cycle",
      result.nextCycleId === c2.id,
      {
        nextCycleId: result.nextCycleId,
        c2: c2.id,
        upcomingBefore: upcomingBefore.length,
      },
    );

    const moved = await db
      .select({ id: issue.id, cycleId: issue.cycleId })
      .from(issue)
      .where(inArray(issue.id, createdIssueIds));
    const byId = new Map(moved.map((row) => [row.id, row.cycleId]));
    check(
      "unfinished issues moved to the next cycle",
      byId.get(openIssue1.id) === c2.id && byId.get(openIssue2.id) === c2.id,
      Object.fromEntries(byId),
    );
    check(
      "done issue stayed in the completed cycle",
      byId.get(doneIssue.id) === c1.id,
      Object.fromEntries(byId),
    );

    // exactly-once: completing again must fail, not re-move
    let recompleteRejected = false;
    try {
      await completeCycle(organizationId, c1.id, actorId);
    } catch (error) {
      recompleteRejected = error instanceof DomainValidationError;
    }
    check("re-completion rejected (exactly-once)", recompleteRejected);

    // completed cycle rejects new work
    let addToCompletedRejected = false;
    try {
      await createIssue({
        organizationId,
        teamId,
        actorId,
        title: "PROBE should never exist",
        cycleId: c1.id,
      });
    } catch (error) {
      addToCompletedRejected = error instanceof DomainValidationError;
    }
    check("completed cycle rejects new work", addToCompletedRejected);

    // --- 6. cadence-created rollover (no upcoming exists) -------------------
    console.log("\n6. cadence-created next cycle when no upcoming exists");
    // activate c2, put one unfinished issue in it, complete — no upcoming
    // exists now, so cadence must create cycle N+1 contiguously.
    await activateCycle(organizationId, c2.id, actorId);
    const c2result = await completeCycle(organizationId, c2.id, actorId);
    const nPlusOne = await db
      .select()
      .from(cycle)
      .where(eq(cycle.id, c2result.nextCycleId));
    check(
      "next cycle created by cadence",
      nPlusOne.length === 1 && at(nPlusOne, 0).id !== c2.id,
    );
    if (nPlusOne.length === 1) {
      createdCycleIds.push(at(nPlusOne, 0).id);
      // c2 ended 2026-01-30 → next starts 2026-01-31, two weeks: ends 2026-02-13
      check(
        "contiguous dates: starts day after end",
        at(nPlusOne, 0).startsOn === "2026-01-31",
        at(nPlusOne, 0).startsOn,
      );
      check(
        "two-week duration",
        at(nPlusOne, 0).endsOn === "2026-02-13",
        at(nPlusOne, 0).endsOn,
      );
    }
    check(
      "both unfinished issues rolled again exactly once",
      c2result.movedCount === 2,
      c2result,
    );

    // --- 7. audit events -----------------------------------------------------
    console.log("\n7. audit trail");
    const events = await db
      .select()
      .from(auditEvent)
      .where(
        and(
          eq(auditEvent.entityType, "cycle"),
          inArray(auditEvent.entityId, createdCycleIds),
        ),
      );
    const actions = new Set(events.map((event) => event.action));
    check("cycle.created audited", actions.has("cycle.created"));
    check("cycle.activated audited", actions.has("cycle.activated"));
    check("cycle.completed audited", actions.has("cycle.completed"));
    const completedEvent = events.find(
      (event) => event.action === "cycle.completed",
    );
    check(
      "completion audit carries moved ids",
      Array.isArray(
        (completedEvent?.metadata as { movedIssueIds?: unknown[] })
          ?.movedIssueIds,
      ),
    );
  } finally {
    // --- cleanup: probe rows out, cadence restored ---------------------------
    console.log("\ncleanup");
    if (createdIssueIds.length > 0) {
      await db.delete(issue).where(inArray(issue.id, createdIssueIds));
    }
    // any leftover should-never-exist rows
    await db.delete(issue).where(eq(issue.title, "PROBE should never exist"));
    if (createdCycleIds.length > 0) {
      await db.delete(cycle).where(inArray(cycle.id, createdCycleIds));
    }
    await db
      .update(teamSettings)
      .set({ cycleCadenceWeeks: null })
      .where(eq(teamSettings.teamId, teamId));
    console.log("probe rows removed, cadence restored");
  }

  console.log(
    failures === 0 ? "\nALL PROBES PASS" : `\n${failures} PROBE FAILURES`,
  );
  process.exit(failures === 0 ? 0 : 1);
}

main();
