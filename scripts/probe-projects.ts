/**
 * Projects correctness probe (spec 005, Movement 1 audit). Empirical, not
 * reasoned: progress computation against fixture issues in known states,
 * delete-with-detach semantics, validation honesty. Run with:
 * bun --conditions=react-server scripts/probe-projects.ts
 * Probe-created rows are cleaned up; audit events remain as dev noise.
 */

import { and, eq, inArray } from "drizzle-orm";

import { DomainValidationError } from "@/data/errors";
import { createIssue } from "@/data/issue-writes";
import { getProjectProgress, getProjectUpdates } from "@/data/project";
import {
  createProjectUpdate,
  deleteProject,
  updateProject,
} from "@/data/project-writes";
import { db } from "@/db";
import {
  issue,
  project,
  projectUpdate,
  teamSettings,
  workflowState,
} from "@/db/schema";

function at<T>(arr: readonly T[], index: number): T {
  const v = arr[index];
  if (v === undefined) throw new Error(`probe row ${index} missing`);
  return v;
}

let failures = 0;
function check(label: string, condition: boolean, detail?: unknown) {
  if (condition) console.log(`  PASS ${label}`);
  else {
    failures += 1;
    console.error(`  FAIL ${label}`, detail ?? "");
  }
}

async function main() {
  const settings = await db.select().from(teamSettings);
  const probeTeam =
    settings.find((r) => r.key === "PROBE") ??
    settings.find((r) => r.key === "SCALE") ??
    at(settings, 0);
  const orgId = probeTeam.organizationId;
  console.log(`probe team: ${probeTeam.key}`);

  const states = await db
    .select()
    .from(workflowState)
    .where(eq(workflowState.teamId, probeTeam.teamId));
  const byCategory = (cat: string) =>
    at(
      states.filter((s) => s.category === cat),
      0,
    );

  // fixture project with issues in known categories
  const projectId = crypto.randomUUID();
  await db.insert(project).values({
    id: projectId,
    organizationId: orgId,
    name: "PROBE progress fixture",
    status: "started",
  });
  const creatorRow = at(
    await db.select({ id: issue.creatorId }).from(issue).limit(1),
    0,
  );
  if (!creatorRow.id) throw new Error("probe needs an issue with a creator");
  const actorId: string = creatorRow.id;

  async function fixtureIssue(category: string) {
    const state = byCategory(category);
    const r = await createIssue({
      organizationId: orgId,
      teamId: probeTeam.teamId,
      actorId,
      title: `PROBE ${category} fixture`,
      stateId: state.id,
      projectId,
    });
    return r.id;
  }

  // 2 completed, 1 started, 1 backlog, 1 canceled -> denominator 4, done 2
  const ids = [
    await fixtureIssue("completed"),
    await fixtureIssue("completed"),
    await fixtureIssue("started"),
    await fixtureIssue("backlog"),
    await fixtureIssue("canceled"),
  ];
  await db.update(issue).set({ projectId }).where(inArray(issue.id, ids));

  const progress = await getProjectProgress(orgId, projectId);
  check(
    "denominator excludes canceled (total 4)",
    progress.total === 4,
    progress,
  );
  check("done counts completed only (2)", progress.done === 2, progress);
  check("percent is 50", progress.percent === 50, progress);
  check("active counts non-terminal (2)", progress.active === 2, progress);

  // empty project -> percent null, honest no-data
  const emptyId = crypto.randomUUID();
  await db.insert(project).values({
    id: emptyId,
    organizationId: orgId,
    name: "PROBE empty fixture",
    status: "planned",
  });
  const emptyProgress = await getProjectProgress(orgId, emptyId);
  check(
    "empty project percent null (no fake 0%)",
    emptyProgress.percent === null,
    emptyProgress,
  );

  // updates: create then read newest-first
  await createProjectUpdate({
    organizationId: orgId,
    projectId,
    actorId,
    health: "on_track",
    body: "first probe update",
  });
  await createProjectUpdate({
    organizationId: orgId,
    projectId,
    actorId,
    health: "at_risk",
    body: "second probe update",
  });
  const updates = await getProjectUpdates(orgId, projectId);
  check(
    "updates newest-first",
    at(updates.items, 0).body === "second probe update",
    updates.items.map((u) => u.body),
  );
  check("health marker carried", at(updates.items, 0).health === "at_risk");

  // validation honesty: end before start rejected
  let rejected = false;
  try {
    await updateProject({
      organizationId: orgId,
      projectId,
      actorId,
      startDate: "2026-06-01",
      targetDate: "2026-01-01",
    });
  } catch (e) {
    rejected = e instanceof DomainValidationError;
  }
  check("end-before-start rejected as domain error", rejected);

  // cross-tenant write protection
  let tenantBlocked = false;
  try {
    await updateProject({
      organizationId: crypto.randomUUID(),
      projectId,
      actorId,
      name: "cross-tenant attempt",
    });
  } catch (e) {
    tenantBlocked = e instanceof DomainValidationError;
  }
  check("cross-tenant write blocked", tenantBlocked);

  // delete with honest detach: issues keep existing, projectId null,
  // updates cascade away
  await deleteProject({ organizationId: orgId, projectId, actorId });
  const surviving = await db
    .select({ id: issue.id, projectId: issue.projectId })
    .from(issue)
    .where(inArray(issue.id, ids));
  check(
    "all 5 issues survive delete",
    surviving.length === 5,
    surviving.length,
  );
  check(
    "every survivor detached (projectId null)",
    surviving.every((r) => r.projectId === null),
  );
  const orphanUpdates = await db
    .select({ id: projectUpdate.id })
    .from(projectUpdate)
    .where(and(eq(projectUpdate.projectId, projectId)));
  check(
    "updates cascade away with project",
    orphanUpdates.length === 0,
    orphanUpdates.length,
  );

  // cleanup fixture rows
  await db.delete(issue).where(inArray(issue.id, ids));
  await db.delete(project).where(eq(project.id, emptyId));

  console.log(failures === 0 ? `\nall passed` : `\n${failures} FAILED`);
  process.exit(failures === 0 ? 0 : 1);
}

main();
