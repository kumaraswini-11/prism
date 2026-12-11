/**
 * Settings correctness probe (spec 005, Movement 2). Empirical, not reasoned:
 * team-key rename semantics, archive behavior, label scope/delete detachment,
 * workflow-state invariants, cross-tenant rejection, and synchronous audit rows.
 * Run with:
 * NODE_ENV=development bun --conditions=react-server scripts/probe-settings.ts
 * Probe-created rows are cleaned up; audit events remain as dev noise.
 */

import { and, eq, inArray, sql } from "drizzle-orm";

import { createCycle } from "@/data/cycle-writes";
import { DomainValidationError } from "@/data/errors";
import { getIssueByIdentifier } from "@/data/issue";
import { createIssue } from "@/data/issue-writes";
import { createLabel, deleteLabel } from "@/data/label-writes";
import { getWorkspaceTeams } from "@/data/team";
import {
  setTeamArchived,
  updateTeamCycleCadence,
  updateTeamKey,
} from "@/data/team-writes";
import {
  createWorkflowState,
  deleteWorkflowState,
  moveWorkflowState,
  setDefaultWorkflowState,
} from "@/data/workflow-writes";
import { db } from "@/db";
import {
  auditEvent,
  issue,
  issueLabel,
  label,
  teamSettings,
  workflowState,
} from "@/db/schema";

function at<T>(rows: readonly T[], index: number): T {
  const value = rows[index];
  if (value === undefined) throw new Error(`probe row ${index} missing`);
  return value;
}

let failures = 0;
function check(labelText: string, condition: boolean, detail?: unknown) {
  if (condition) console.log(`  PASS ${labelText}`);
  else {
    failures += 1;
    console.error(`  FAIL ${labelText}`, detail ?? "");
  }
}

async function expectDomainError(
  labelText: string,
  action: () => Promise<unknown>,
) {
  try {
    await action();
    check(labelText, false, "expected DomainValidationError, got success");
  } catch (error) {
    check(labelText, error instanceof DomainValidationError, error);
  }
}

async function auditCount(action: string, entityId: string) {
  const rows = await db
    .select({ id: auditEvent.id })
    .from(auditEvent)
    .where(
      and(eq(auditEvent.action, action), eq(auditEvent.entityId, entityId)),
    );
  return rows.length;
}

async function main() {
  const settings = await db.select().from(teamSettings);
  if (settings.length === 0) throw new Error("probe needs at least one team");
  const probeTeam =
    settings.find((row) => row.key === "PROBE") ??
    settings.find((row) => row.key === "SCALE") ??
    at(settings, 0);
  const otherTeam = settings.find(
    (row) => row.organizationId !== probeTeam.organizationId,
  );
  const organizationId = probeTeam.organizationId;
  const teamId = probeTeam.teamId;
  console.log(`probe team: ${probeTeam.key} (${teamId})`);

  const actorRows = await db.execute(sql`select id from "user" limit 1`);
  const actorId = (at(actorRows.rows, 0) as { id: string }).id;
  const original = at(
    await db.select().from(teamSettings).where(eq(teamSettings.teamId, teamId)),
    0,
  );
  const createdIssueIds: string[] = [];
  const createdLabelIds: string[] = [];
  const createdStateIds: string[] = [];
  let keyChanged = false;
  let archived = false;

  try {
    console.log("\n1. team key rename is read-time, not stored history");
    const created = await createIssue({
      organizationId,
      teamId,
      actorId,
      title: "PROBE settings key fixture",
    });
    createdIssueIds.push(created.id);
    const issueRow = at(
      await db.select().from(issue).where(eq(issue.id, created.id)),
      0,
    );
    const suffix = String(Math.floor(Math.random() * 900) + 100);
    const renamedKey = `P${suffix}`.slice(0, 7);
    if (renamedKey === original.key)
      throw new Error("probe generated the original key");
    await updateTeamKey({ organizationId, teamId, actorId, key: renamedKey });
    keyChanged = true;
    const renamed = await getIssueByIdentifier(
      organizationId,
      `${renamedKey}-${issueRow.number}`,
    );
    const old = await getIssueByIdentifier(
      organizationId,
      `${original.key}-${issueRow.number}`,
    );
    check(
      "new key resolves the existing issue immediately",
      renamed?.id === created.id,
      renamed,
    );
    check("old key no longer resolves", old === null, old);
    check(
      "team.key_updated audit row exists",
      (await auditCount("team.key_updated", teamId)) > 0,
    );

    console.log(
      "\n2. archive hides active pickers and blocks new work honestly",
    );
    await setTeamArchived({ organizationId, teamId, actorId, archived: true });
    archived = true;
    const activeTeams = await getWorkspaceTeams(organizationId);
    check(
      "archived team leaves active team read model",
      !activeTeams.some((team) => team.id === teamId),
    );
    await expectDomainError(
      "creating an issue in an archived team is rejected",
      () =>
        createIssue({
          organizationId,
          teamId,
          actorId,
          title: "PROBE archived write",
        }),
    );
    await expectDomainError(
      "creating a cycle in an archived team is rejected",
      () =>
        createCycle({
          organizationId,
          teamId,
          actorId,
          startsOn: "2026-01-01",
          endsOn: "2026-01-14",
        }),
    );
    await setTeamArchived({ organizationId, teamId, actorId, archived: false });
    archived = false;
    check(
      "unarchive restores the active team read model",
      (await getWorkspaceTeams(organizationId)).some(
        (team) => team.id === teamId,
      ),
    );
    check(
      "team archive audit rows exist",
      (await auditCount("team.archived", teamId)) > 0 &&
        (await auditCount("team.unarchived", teamId)) > 0,
    );

    console.log("\n3. cadence is a real team setting");
    await updateTeamCycleCadence({
      organizationId,
      teamId,
      actorId,
      cadenceWeeks: 3,
    });
    const cadenceRow = at(
      await db
        .select()
        .from(teamSettings)
        .where(eq(teamSettings.teamId, teamId)),
      0,
    );
    check(
      "cadence persists",
      cadenceRow.cycleCadenceWeeks === 3,
      cadenceRow.cycleCadenceWeeks,
    );
    check(
      "cadence audit row exists",
      (await auditCount("team.cycle_cadence_updated", teamId)) > 0,
    );
    await expectDomainError("unsupported cadence values are rejected", () =>
      updateTeamCycleCadence({
        organizationId,
        teamId,
        actorId,
        cadenceWeeks: 5,
      }),
    );

    console.log(
      "\n4. labels are scoped, unique honestly, and detach on delete",
    );
    const name = `PROBE Label ${Date.now()}`;
    const workspaceLabel = await createLabel({
      organizationId,
      teamId: null,
      actorId,
      name,
      color: "#aa3366",
    });
    createdLabelIds.push(workspaceLabel.id);
    const teamLabel = await createLabel({
      organizationId,
      teamId,
      actorId,
      name,
      color: "#3366aa",
    });
    createdLabelIds.push(teamLabel.id);
    check(
      "same name can exist in workspace and team scopes",
      workspaceLabel.id !== teamLabel.id,
    );
    await expectDomainError(
      "case-insensitive duplicate workspace label is rejected",
      () =>
        createLabel({
          organizationId,
          teamId: null,
          actorId,
          name: name.toLowerCase(),
          color: "#112233",
        }),
    );
    if (otherTeam) {
      await expectDomainError("team label scope cannot cross tenancy", () =>
        createLabel({
          organizationId,
          teamId: otherTeam.teamId,
          actorId,
          name: "cross tenant",
          color: "#112233",
        }),
      );
      await expectDomainError("team key writes cannot cross tenancy", () =>
        updateTeamKey({
          organizationId,
          teamId: otherTeam.teamId,
          actorId,
          key: "X999",
        }),
      );
    } else {
      console.log("  SKIP cross-tenant checks (database has one workspace)");
    }
    const labeledIssue = await createIssue({
      organizationId,
      teamId,
      actorId,
      title: "PROBE labeled fixture",
      labelIds: [workspaceLabel.id],
    });
    createdIssueIds.push(labeledIssue.id);
    await deleteLabel({ organizationId, labelId: workspaceLabel.id, actorId });
    const survivingIssue = await db
      .select()
      .from(issue)
      .where(eq(issue.id, labeledIssue.id));
    const attachments = await db
      .select()
      .from(issueLabel)
      .where(eq(issueLabel.labelId, workspaceLabel.id));
    check("label deletion preserves the issue", survivingIssue.length === 1);
    check(
      "label deletion detaches issue_label rows",
      attachments.length === 0,
      attachments,
    );
    check(
      "label audit rows exist",
      (await auditCount("label.created", workspaceLabel.id)) > 0 &&
        (await auditCount("label.deleted", workspaceLabel.id)) > 0,
    );

    console.log("\n5. workflow default, reorder, duplicate, and delete guards");
    await expectDomainError(
      "triage states cannot be created before triage exists",
      () =>
        createWorkflowState({
          organizationId,
          teamId,
          actorId,
          name: `PROBE triage write ${Date.now()}`,
          color: "#333333",
          category: "triage",
        }),
    );
    const stateA = await createWorkflowState({
      organizationId,
      teamId,
      actorId,
      name: `PROBE A ${Date.now()}`,
      color: "#111111",
      category: "unstarted",
    });
    const stateB = await createWorkflowState({
      organizationId,
      teamId,
      actorId,
      name: `PROBE B ${Date.now()}`,
      color: "#222222",
      category: "unstarted",
    });
    createdStateIds.push(stateA.id, stateB.id);
    try {
      const rows = await db
        .select()
        .from(workflowState)
        .where(eq(workflowState.id, stateA.id));
      await createWorkflowState({
        organizationId,
        teamId,
        actorId,
        name: at(rows, 0).name.toLowerCase(),
        color: "#111111",
        category: "unstarted",
      });
      check(
        "case-insensitive duplicate state name is rejected",
        false,
        "duplicate succeeded",
      );
    } catch (error) {
      check(
        "case-insensitive duplicate state name is rejected",
        error instanceof DomainValidationError,
        error,
      );
    }

    const originalDefault = at(
      await db
        .select()
        .from(workflowState)
        .where(
          and(
            eq(workflowState.teamId, teamId),
            eq(workflowState.isDefault, true),
          ),
        ),
      0,
    );
    await setDefaultWorkflowState({
      organizationId,
      teamId,
      stateId: stateA.id,
      actorId,
    });
    let defaults = await db
      .select()
      .from(workflowState)
      .where(
        and(
          eq(workflowState.teamId, teamId),
          eq(workflowState.isDefault, true),
        ),
      );
    check(
      "default swap leaves exactly one default",
      defaults.length === 1 && defaults[0]?.id === stateA.id,
      defaults.map((row) => row.id),
    );
    await setDefaultWorkflowState({
      organizationId,
      teamId,
      stateId: originalDefault.id,
      actorId,
    });
    defaults = await db
      .select()
      .from(workflowState)
      .where(
        and(
          eq(workflowState.teamId, teamId),
          eq(workflowState.isDefault, true),
        ),
      );
    check(
      "default restores atomically",
      defaults.length === 1 && defaults[0]?.id === originalDefault.id,
    );
    check(
      "default audit rows exist",
      (await auditCount("workflow_state.default_changed", stateA.id)) > 0,
    );

    await moveWorkflowState({
      organizationId,
      teamId,
      stateId: stateB.id,
      actorId,
      direction: "up",
    });
    const positions = await db
      .select()
      .from(workflowState)
      .where(inArray(workflowState.id, [stateA.id, stateB.id]));
    const positionA = positions.find((row) => row.id === stateA.id)?.position;
    const positionB = positions.find((row) => row.id === stateB.id)?.position;
    check(
      "reorder moves the target before its former neighbor",
      positionB !== undefined &&
        positionA !== undefined &&
        positionB < positionA,
      positions,
    );
    check(
      "reorder writes distinct normalized positions",
      new Set(positions.map((row) => row.position)).size === positions.length,
      positions,
    );

    const blockedIssue = await createIssue({
      organizationId,
      teamId,
      actorId,
      title: "PROBE state-delete fixture",
      stateId: stateB.id,
    });
    createdIssueIds.push(blockedIssue.id);
    await expectDomainError("deleting a state with issues is rejected", () =>
      deleteWorkflowState({
        organizationId,
        teamId,
        stateId: stateB.id,
        actorId,
      }),
    );
    await db.delete(issue).where(eq(issue.id, blockedIssue.id));
    createdIssueIds.splice(createdIssueIds.indexOf(blockedIssue.id), 1);
    await deleteWorkflowState({
      organizationId,
      teamId,
      stateId: stateB.id,
      actorId,
    });
    createdStateIds.splice(createdStateIds.indexOf(stateB.id), 1);
    const deletedRows = await db
      .select()
      .from(workflowState)
      .where(eq(workflowState.id, stateB.id));
    check("empty non-default non-last state deletes", deletedRows.length === 0);

    const triageId = crypto.randomUUID();
    await db.insert(workflowState).values({
      id: triageId,
      organizationId,
      teamId,
      name: `PROBE triage ${Date.now()}`,
      color: "#888888",
      category: "triage",
      position: 0,
      isDefault: false,
    });
    createdStateIds.push(triageId);
    await expectDomainError(
      "deleting the last state in a category is rejected",
      () =>
        deleteWorkflowState({
          organizationId,
          teamId,
          stateId: triageId,
          actorId,
        }),
    );
  } finally {
    if (keyChanged) {
      await db
        .update(teamSettings)
        .set({ key: original.key })
        .where(eq(teamSettings.teamId, teamId));
    }
    if (archived) {
      await db
        .update(teamSettings)
        .set({ archivedAt: original.archivedAt })
        .where(eq(teamSettings.teamId, teamId));
    }
    await db
      .update(teamSettings)
      .set({ cycleCadenceWeeks: original.cycleCadenceWeeks })
      .where(eq(teamSettings.teamId, teamId));
    if (createdIssueIds.length)
      await db.delete(issue).where(inArray(issue.id, createdIssueIds));
    if (createdLabelIds.length)
      await db.delete(label).where(inArray(label.id, createdLabelIds));
    if (createdStateIds.length)
      await db
        .delete(workflowState)
        .where(inArray(workflowState.id, createdStateIds));
  }

  if (failures > 0) {
    console.error(`\n${failures} probe check(s) failed`);
    process.exit(1);
  }
  console.log("\nsettings probe passed");
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
