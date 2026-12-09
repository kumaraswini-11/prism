/**
 * Scale probe seed — generates a realistic large issue set into a dedicated
 * "Scale Probe" team so performance measurements run against honest data
 * shapes rather than synthetic uniform rows.
 *
 * Distribution choices mirror a real team: most work unstarted/in-progress,
 * priority skewed to none/medium, ~70% assigned, sparse labels/estimates/
 * due dates. Order keys chain through fractional indexing exactly like the
 * runtime write path, so ordering cost measurements are representative.
 *
 * Idempotent: finds or creates the probe team, then tops the issue count
 * up to the target — safe to re-run, never duplicates. Seed rows skip the
 * audit trail deliberately: audit events record domain actor behavior and
 * a seed script is infrastructure, not an actor.
 *
 * Run with: NODE_ENV=development bun scripts/seed-scale-probe.ts [count]
 * Default count: 500.
 */

import { and, asc, eq, sql } from "drizzle-orm";
import { generateKeyBetween } from "fractional-indexing";

import { db } from "@/db";
import { member, team, teamSettings } from "@/db/schema";
import { issue, issueLabel } from "@/db/schema/issue";
import { label } from "@/db/schema/label";
import { workflowState } from "@/db/schema/workflow";
import { bootstrapTeamGraph } from "@/db/seed";

const TARGET = Number(process.argv[2] ?? 500);
const TEAM_NAME = "Scale Probe";

const WORDS_A = [
  "Improve",
  "Fix",
  "Add",
  "Refactor",
  "Remove",
  "Update",
  "Investigate",
  "Document",
  "Migrate",
  "Optimize",
];
const WORDS_B = [
  "onboarding flow",
  "search indexing",
  "cache invalidation",
  "error boundaries",
  "API rate limiting",
  "notification pipeline",
  "permission checks",
  "keyboard shortcuts",
  "bulk actions",
  "import wizard",
  "audit log export",
  "webhook retries",
  "session handling",
  "file uploads",
  "email templates",
];

function pick<T>(arr: readonly T[]): T {
  const item = arr[Math.floor(Math.random() * arr.length)];
  if (item === undefined) throw new Error("pick() called with an empty array");
  return item;
}

async function main() {
  console.log(`Scale probe seed — target ${TARGET} issues`);

  // Anchor the probe team in the organization with the most members — the
  // richest assignee distribution available.
  const orgCounts = await db
    .select({ organizationId: member.organizationId, n: sql<number>`count(*)` })
    .from(member)
    .groupBy(member.organizationId)
    .orderBy(sql`count(*) desc`)
    .limit(1);
  const organizationId = orgCounts[0]?.organizationId;
  if (!organizationId) throw new Error("No organization with members found.");

  const found = (
    await db
      .select()
      .from(team)
      .where(
        and(eq(team.organizationId, organizationId), eq(team.name, TEAM_NAME)),
      )
      .limit(1)
  )[0];

  let probeTeam = found;
  if (!probeTeam) {
    const id = crypto.randomUUID();
    const now = new Date();
    await db.insert(team).values({
      id,
      name: TEAM_NAME,
      organizationId,
      createdAt: now,
      updatedAt: now,
    });
    await bootstrapTeamGraph({ id, name: TEAM_NAME, organizationId });
    probeTeam = {
      id,
      name: TEAM_NAME,
      organizationId,
      memberCount: 0,
      createdAt: now,
      updatedAt: now,
    };
    console.log(`  created team "${TEAM_NAME}" (${id})`);
  } else {
    console.log(`  reusing team "${TEAM_NAME}" (${probeTeam.id})`);
  }

  const states = await db
    .select()
    .from(workflowState)
    .where(eq(workflowState.teamId, probeTeam.id))
    .orderBy(asc(workflowState.position));
  const labels = await db
    .select()
    .from(label)
    .where(eq(label.organizationId, organizationId));
  const members = await db
    .select({ userId: member.userId })
    .from(member)
    .where(eq(member.organizationId, organizationId));
  const firstState = states[0];
  if (!firstState || members.length === 0) {
    throw new Error("Probe team missing states or the org has no members.");
  }
  const fallbackStateId = firstState.id;

  const existing = await db
    .select({
      n: sql<number>`count(*)`,
      maxNumber: sql<number>`coalesce(max(${issue.number}), 0)`,
    })
    .from(issue)
    .where(eq(issue.teamId, probeTeam.id));
  const existingRow = existing[0];
  if (!existingRow) throw new Error("Count query returned no rows.");
  const deficit = TARGET - Number(existingRow.n);
  if (deficit <= 0) {
    console.log(`  already at ${existingRow.n} issues — nothing to do`);
    process.exit(0);
  }
  console.log(`  generating ${deficit} issues (existing ${existingRow.n})`);

  // State distribution: backlog 15%, unstarted 30%, started 30%,
  // completed 20%, canceled 5% — realistic pipeline shape.
  const byCategory = new Map(states.map((s) => [s.category, s]));
  const stateWeights: Array<[string, number]> = [
    [byCategory.get("backlog")?.id ?? fallbackStateId, 0.15],
    [byCategory.get("unstarted")?.id ?? fallbackStateId, 0.3],
    [byCategory.get("started")?.id ?? fallbackStateId, 0.3],
    [byCategory.get("completed")?.id ?? fallbackStateId, 0.2],
    [byCategory.get("canceled")?.id ?? fallbackStateId, 0.05],
  ];
  const stateFor = (roll: number) => {
    let acc = 0;
    for (const [id, w] of stateWeights) {
      acc += w;
      if (roll < acc) return id;
    }
    const last = stateWeights[stateWeights.length - 1];
    if (!last) throw new Error("State weights empty.");
    return last[0];
  };
  const categoryOf = new Map(states.map((s) => [s.id, s.category]));

  const lastKey = await db
    .select({ orderKey: issue.orderKey })
    .from(issue)
    .where(eq(issue.teamId, probeTeam.id))
    .orderBy(sql`${issue.orderKey} desc`)
    .limit(1);

  const startNumber = Number(existingRow.maxNumber) + 1;
  const now = Date.now();
  const rows: (typeof issue.$inferInsert)[] = [];
  const labelRows: (typeof issueLabel.$inferInsert)[] = [];
  let key = lastKey[0]?.orderKey ?? null;

  for (let i = 0; i < deficit; i++) {
    key = generateKeyBetween(key, null);
    const id = crypto.randomUUID();
    const stateId = stateFor(Math.random());
    const category = categoryOf.get(stateId);
    // Spread creation over the past 90 days; lifecycle timestamps follow
    // the category honestly so probe data exercises real rendering paths.
    const createdAt = new Date(
      now - Math.floor(Math.random() * 90) * 86_400_000,
    );
    const startedAt =
      category === "started" || category === "completed"
        ? new Date(createdAt.getTime() + 86_400_000)
        : null;
    const completedAt =
      category === "completed"
        ? new Date(createdAt.getTime() + 2 * 86_400_000)
        : null;
    const assigned = Math.random() < 0.7;
    rows.push({
      id,
      organizationId,
      teamId: probeTeam.id,
      number: startNumber + i,
      title: `${pick(WORDS_A)} ${pick(WORDS_B)}`,
      description:
        Math.random() < 0.5
          ? `Probe issue ${startNumber + i}: generated scale-test content with enough text to resemble real descriptions.`
          : null,
      stateId,
      priority: pick([0, 0, 0, 1, 2, 3, 3, 4, 4]),
      estimate: Math.random() < 0.4 ? pick([1, 2, 3, 5, 8]) : null,
      assigneeId: assigned ? pick(members).userId : null,
      creatorId: pick(members).userId,
      projectId: null,
      parentId: null,
      dueDate:
        Math.random() < 0.3
          ? new Date(now + Math.floor(Math.random() * 30) * 86_400_000)
              .toISOString()
              .slice(0, 10)
          : null,
      orderKey: key,
      startedAt,
      completedAt,
      canceledAt:
        category === "canceled"
          ? new Date(createdAt.getTime() + 86_400_000)
          : null,
      createdAt,
      updatedAt: createdAt,
    });
    // 0–2 random labels per issue, no duplicates.
    const labelCount = Math.random() < 0.5 ? 0 : Math.random() < 0.7 ? 1 : 2;
    const chosen = new Set<string>();
    for (let l = 0; l < labelCount && labels.length > 0; l++) {
      chosen.add(pick(labels).id);
    }
    for (const labelId of chosen) {
      labelRows.push({ organizationId, issueId: id, labelId });
    }
  }

  // Chunked inserts — chunks keep memory flat and give progress output on
  // larger targets.
  const CHUNK = 100;
  for (let i = 0; i < rows.length; i += CHUNK) {
    await db.insert(issue).values(rows.slice(i, i + CHUNK));
    process.stdout.write(
      `\r  inserted ${Math.min(i + CHUNK, rows.length)}/${rows.length}`,
    );
  }
  if (labelRows.length > 0) {
    for (let i = 0; i < labelRows.length; i += CHUNK) {
      await db.insert(issueLabel).values(labelRows.slice(i, i + CHUNK));
    }
  }
  await db
    .update(teamSettings)
    .set({ lastIssueNumber: startNumber + deficit - 1 })
    .where(eq(teamSettings.teamId, probeTeam.id));

  console.log(
    `\nDone. Team "${TEAM_NAME}" now holds ${Number(existingRow.n) + deficit} issues, ${labelRows.length} label assignments.`,
  );
  process.exit(0);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
