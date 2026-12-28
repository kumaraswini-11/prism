"use server";

import { headers } from "next/headers";

import { writeAuditEventSafely } from "@/data/audit";
import { getTeamMembershipAuditContext } from "@/data/team";
import {
  setTeamArchived,
  updateTeamCycleCadence,
  updateTeamKey,
  updateTeamVisualIdentity,
} from "@/data/team-writes";
import {
  createWorkflowState,
  deleteWorkflowState,
  moveWorkflowState,
  setDefaultWorkflowState,
  updateWorkflowState,
} from "@/data/workflow-writes";
import { runWorkspaceAction } from "@/data/workspace";
import {
  archiveFlagSchema,
  teamCadenceSchema,
  teamIdentitySchema,
  teamKeySchema,
  teamMembershipSchema,
  teamNameSchema,
  workflowMoveDirectionSchema,
  workflowStateSchema,
} from "@/features/team/schemas";
import { actionError, validationFailure } from "@/lib/action-helpers";
import { auth } from "@/lib/auth";
import { idSchema } from "@/lib/validation";

export async function renameTeamAction(slug: string, values: unknown) {
  const parsed = teamNameSchema.safeParse(values);
  if (!parsed.success) {
    return validationFailure(parsed.error, "Enter a valid team name.");
  }
  return runWorkspaceAction(
    slug,
    { team: ["update"] },
    async ({ workspace }) => {
      await auth.api.updateTeam({
        headers: await headers(),
        body: {
          teamId: parsed.data.teamId,
          data: { name: parsed.data.name, organizationId: workspace.id },
        },
      });
      return { ok: true as const };
    },
  );
}

export async function updateTeamIdentityAction(slug: string, values: unknown) {
  const parsed = teamIdentitySchema.safeParse(values);
  if (!parsed.success) {
    return validationFailure(parsed.error, "Choose a valid icon and color.");
  }
  return runWorkspaceAction(
    slug,
    { team: ["update"] },
    async ({ workspace, session }) => {
      await updateTeamVisualIdentity({
        organizationId: workspace.id,
        actorId: session.user.id,
        teamId: parsed.data.teamId,
        icon: parsed.data.icon ?? null,
        color: parsed.data.color ?? null,
      });
      return { ok: true as const };
    },
  );
}

export async function updateTeamKeyAction(slug: string, values: unknown) {
  const parsed = teamKeySchema.safeParse(values);
  if (!parsed.success) {
    return validationFailure(
      parsed.error,
      "Use 1–7 letters or numbers, starting with a letter.",
    );
  }
  return runWorkspaceAction(
    slug,
    { team: ["update"] },
    async ({ workspace, session }) => {
      await updateTeamKey({
        organizationId: workspace.id,
        actorId: session.user.id,
        ...parsed.data,
      });
      return { ok: true as const };
    },
  );
}

export async function setTeamArchivedAction(
  slug: string,
  teamId: unknown,
  archived: unknown,
) {
  const parsedId = idSchema.safeParse(teamId);
  const parsedArchived = archiveFlagSchema.safeParse(archived);
  if (!parsedId.success || !parsedArchived.success) {
    return actionError("validation", "Invalid team archive request.");
  }
  return runWorkspaceAction(
    slug,
    { team: ["update"] },
    async ({ workspace, session }) => {
      await setTeamArchived({
        organizationId: workspace.id,
        teamId: parsedId.data,
        archived: parsedArchived.data,
        actorId: session.user.id,
      });
      return { ok: true as const };
    },
  );
}

export async function updateTeamCadenceAction(slug: string, values: unknown) {
  const parsed = teamCadenceSchema.safeParse(values);
  if (!parsed.success) {
    return validationFailure(parsed.error, "Choose a valid cadence.");
  }
  return runWorkspaceAction(
    slug,
    { team: ["update"] },
    async ({ workspace, session }) => {
      await updateTeamCycleCadence({
        organizationId: workspace.id,
        teamId: parsed.data.teamId,
        cadenceWeeks:
          parsed.data.cadenceWeeks === 0 ? null : parsed.data.cadenceWeeks,
        actorId: session.user.id,
      });
      return { ok: true as const };
    },
  );
}

export async function deleteTeamAction(slug: string, teamId: unknown) {
  const parsedId = idSchema.safeParse(teamId);
  if (!parsedId.success) {
    return actionError("validation", "Invalid team.");
  }
  const validTeamId = parsedId.data;
  return runWorkspaceAction(
    slug,
    { team: ["delete"] },
    async ({ workspace, session }) => {
      // The plugin refuses to remove the session's active team because it does
      // not retire that pointer itself. Clear it first so the invariant the
      // plugin protects stays true; permission, last-team, and issue-count
      // checks still run plugin-side afterward.
      const requestHeaders = await headers();
      const wasActiveTeam = session.session.activeTeamId === validTeamId;
      if (wasActiveTeam) {
        await auth.api.setActiveTeam({
          headers: requestHeaders,
          body: { teamId: null },
        });
      }
      try {
        await auth.api.removeTeam({
          headers: requestHeaders,
          body: { teamId: validTeamId, organizationId: workspace.id },
        });
      } catch (error) {
        if (wasActiveTeam) {
          try {
            await auth.api.setActiveTeam({
              headers: requestHeaders,
              body: { teamId: validTeamId },
            });
          } catch {
            // Original error remains the honest one.
          }
        }
        throw error;
      }
      return { ok: true as const };
    },
  );
}

export async function addTeamMemberAction(slug: string, values: unknown) {
  const parsed = teamMembershipSchema.safeParse(values);
  if (!parsed.success) {
    return validationFailure(parsed.error, "Choose a member to add.");
  }
  return runWorkspaceAction(
    slug,
    { member: ["update"] },
    async ({ workspace, session }) => {
      const auditContext = await getTeamMembershipAuditContext(
        workspace.id,
        parsed.data.teamId,
        parsed.data.userId,
      );
      await auth.api.addTeamMember({
        headers: await headers(),
        body: { ...parsed.data, organizationId: workspace.id },
      });
      await writeAuditEventSafely({
        organizationId: workspace.id,
        actorId: session.user.id,
        action: "team.member_added",
        entityType: "team_member",
        entityId: `${parsed.data.teamId}:${parsed.data.userId}`,
        metadata: {
          teamId: parsed.data.teamId,
          userId: parsed.data.userId,
          ...auditContext,
        },
      });
      return { ok: true as const };
    },
  );
}

export async function removeTeamMemberAction(slug: string, values: unknown) {
  const parsed = teamMembershipSchema.safeParse(values);
  if (!parsed.success) {
    return validationFailure(parsed.error, "Choose a member to remove.");
  }
  return runWorkspaceAction(
    slug,
    { member: ["delete"] },
    async ({ workspace, session }) => {
      const auditContext = await getTeamMembershipAuditContext(
        workspace.id,
        parsed.data.teamId,
        parsed.data.userId,
      );
      await auth.api.removeTeamMember({
        headers: await headers(),
        body: { ...parsed.data, organizationId: workspace.id },
      });
      await writeAuditEventSafely({
        organizationId: workspace.id,
        actorId: session.user.id,
        action: "team.member_removed",
        entityType: "team_member",
        entityId: `${parsed.data.teamId}:${parsed.data.userId}`,
        metadata: {
          teamId: parsed.data.teamId,
          userId: parsed.data.userId,
          ...auditContext,
        },
      });
      return { ok: true as const };
    },
  );
}

export async function saveWorkflowStateAction(slug: string, values: unknown) {
  const parsed = workflowStateSchema.safeParse(values);
  if (!parsed.success) {
    return validationFailure(
      parsed.error,
      "Check the state name, color, and category.",
    );
  }
  return runWorkspaceAction(
    slug,
    { team: ["update"] },
    async ({ workspace, session }) => {
      const input = {
        organizationId: workspace.id,
        teamId: parsed.data.teamId,
        actorId: session.user.id,
        name: parsed.data.name,
        color: parsed.data.color,
      };
      if (parsed.data.stateId) {
        await updateWorkflowState({ ...input, stateId: parsed.data.stateId });
      } else {
        await createWorkflowState({ ...input, category: parsed.data.category });
      }
      return { ok: true as const };
    },
  );
}

export async function setDefaultWorkflowStateAction(
  slug: string,
  teamId: unknown,
  stateId: unknown,
) {
  const parsedTeamId = idSchema.safeParse(teamId);
  const parsedStateId = idSchema.safeParse(stateId);
  if (!parsedTeamId.success || !parsedStateId.success) {
    return actionError("validation", "Invalid workflow state.");
  }
  return runWorkspaceAction(
    slug,
    { team: ["update"] },
    async ({ workspace, session }) => {
      await setDefaultWorkflowState({
        organizationId: workspace.id,
        teamId: parsedTeamId.data,
        stateId: parsedStateId.data,
        actorId: session.user.id,
      });
      return { ok: true as const };
    },
  );
}

export async function moveWorkflowStateAction(
  slug: string,
  teamId: unknown,
  stateId: unknown,
  direction: unknown,
) {
  const parsedTeamId = idSchema.safeParse(teamId);
  const parsedStateId = idSchema.safeParse(stateId);
  const parsed = workflowMoveDirectionSchema.safeParse(direction);
  if (!parsedTeamId.success || !parsedStateId.success || !parsed.success) {
    return actionError("validation", "Invalid move direction.");
  }
  return runWorkspaceAction(
    slug,
    { team: ["update"] },
    async ({ workspace, session }) => {
      await moveWorkflowState({
        organizationId: workspace.id,
        teamId: parsedTeamId.data,
        stateId: parsedStateId.data,
        direction: parsed.data,
        actorId: session.user.id,
      });
      return { ok: true as const };
    },
  );
}

export async function deleteWorkflowStateAction(
  slug: string,
  teamId: unknown,
  stateId: unknown,
) {
  const parsedTeamId = idSchema.safeParse(teamId);
  const parsedStateId = idSchema.safeParse(stateId);
  if (!parsedTeamId.success || !parsedStateId.success) {
    return actionError("validation", "Invalid workflow state.");
  }
  return runWorkspaceAction(
    slug,
    { team: ["update"] },
    async ({ workspace, session }) => {
      await deleteWorkflowState({
        organizationId: workspace.id,
        teamId: parsedTeamId.data,
        stateId: parsedStateId.data,
        actorId: session.user.id,
      });
      return { ok: true as const };
    },
  );
}
