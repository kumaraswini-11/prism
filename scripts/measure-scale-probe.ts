/**
 * Scale probe measurement — times the exact query shapes the issues page
 * runs, against the seeded Scale Probe team. Pairs with browser-side
 * measurement (DOM counts, long tasks) for the full picture.
 *
 * Run with: NODE_ENV=development bun scripts/measure-scale-probe.ts
 */

import { and, asc, eq, inArray, sql } from "drizzle-orm";

import { db } from "@/db";
import { team, teamSettings, user } from "@/db/schema";
import { issue, issueLabel } from "@/db/schema/issue";
import { workflowState } from "@/db/schema/workflow";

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

  // The exact getTeamIssues shape: joins + order, unfiltered.
  const runMainQuery = () =>
    db
      .select({
        id: issue.id,
        title: issue.title,
        number: issue.number,
        priority: issue.priority,
        estimate: issue.estimate,
        dueDate: issue.dueDate,
        orderKey: issue.orderKey,
        stateId: issue.stateId,
        assigneeId: issue.assigneeId,
      })
      .from(issue)
      .innerJoin(teamSettings, eq(teamSettings.teamId, issue.teamId))
      .innerJoin(
        workflowState,
        and(
          eq(workflowState.id, issue.stateId),
          eq(workflowState.teamId, issue.teamId),
        ),
      )
      .leftJoin(user, eq(user.id, issue.assigneeId))
      .where(
        and(
          eq(issue.organizationId, organizationId),
          eq(issue.teamId, probeTeam.id),
        ),
      )
      .orderBy(asc(issue.orderKey), asc(issue.number));

  for (let run = 1; run <= 3; run++) {
    const rows = await timeIt(`main join query (run ${run})`, runMainQuery);
    if (run === 1) {
      const json = JSON.stringify(rows);
      console.log(
        `  rows: ${rows.length}, serialized payload: ${(json.length / 1024).toFixed(0)}kb`,
      );
    }
  }

  // The label attach second query (inArray batch).
  const allIds = (await runMainQuery()).map((r) => r.id);
  for (let run = 1; run <= 3; run++) {
    await timeIt(`label batch query (run ${run})`, () =>
      db
        .select()
        .from(issueLabel)
        .where(
          and(
            inArray(issueLabel.issueId, allIds),
            eq(issueLabel.organizationId, organizationId),
          ),
        ),
    );
  }

  // A filtered variant — the EXITS label subquery shape.
  const someLabels = await db.select().from(issueLabel).limit(1);
  const sampleLabelId = someLabels[0]?.labelId;
  if (sampleLabelId) {
    await timeIt("filtered query (label EXISTS)", () =>
      db
        .select({ id: issue.id })
        .from(issue)
        .where(
          and(
            eq(issue.teamId, probeTeam.id),
            sql`exists (select 1 from ${issueLabel} where ${issueLabel.issueId} = ${issue.id} and ${issueLabel.organizationId} = ${organizationId} and ${issueLabel.labelId} = ${sampleLabelId})`,
          ),
        ),
    );
  }

  console.log("\nNote: db timing is the floor, not the wall — the suspected");
  console.log("wall is client rendering. Browser measurements next.");
  process.exit(0);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
