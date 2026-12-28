"use server";

import { revalidatePath } from "next/cache";
import { headers } from "next/headers";
import { z } from "zod";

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
import { requireWorkspacePermission, toActionError } from "@/data/workspace";
import {
  teamCadenceSchema,
  teamKeySchema,
  teamMembershipSchema,
  teamNameSchema,
  workflowStateSchema,
} from "@/features/settings/schemas";
import { auth } from "@/lib/auth";
import {
  entityColorSchema,
  entityIconSchema,
  idSchema,
} from "@/lib/validation";

async function teamPermission(slug: string, action: "update" | "delete") {
  return requireWorkspacePermission(slug, { team: [action] });
}

export async function renameTeamAction(slug: string, values: unknown) {
  const parsed = teamNameSchema.safeParse(values);
  if (!parsed.success) return { error: "Enter a valid team name." };
  try {
    const { workspace } = await teamPermission(slug, "update");
    await auth.api.updateTeam({
      headers: await headers(),
      body: {
        teamId: parsed.data.teamId,
        data: { name: parsed.data.name, organizationId: workspace.id },
      },
    });
    revalidatePath(`/${workspace.slug}`, "layout");
    return { ok: true as const };
  } catch (error) {
    return toActionError(error);
  }
}

// Vocabulary-validated server-side, not just in the client form — a crafted
// payload can never store an off-vocabulary name.
const teamIdentitySchema = z.object({
  teamId: idSchema,
  icon: entityIconSchema,
  color: entityColorSchema,
});

export async function updateTeamIdentityAction(slug: string, values: unknown) {
  const parsed = teamIdentitySchema.safeParse(values);
  if (!parsed.success) return { error: "Choose a valid icon and color." };
  try {
    const { workspace, session } = await teamPermission(slug, "update");
    await updateTeamVisualIdentity({
      organizationId: workspace.id,
      actorId: session.user.id,
      teamId: parsed.data.teamId,
      icon: parsed.data.icon ?? null,
      color: parsed.data.color ?? null,
    });
    revalidatePath(`/${workspace.slug}`, "layout");
    return { ok: true as const };
  } catch (error) {
    return toActionError(error);
  }
}

export async function updateTeamKeyAction(slug: string, values: unknown) {
  const parsed = teamKeySchema.safeParse(values);
  if (!parsed.success)
    return { error: "Use 1–7 letters or numbers, starting with a letter." };
  try {
    const { workspace, session } = await teamPermission(slug, "update");
    await updateTeamKey({
      organizationId: workspace.id,
      actorId: session.user.id,
      ...parsed.data,
    });
    revalidatePath(`/${workspace.slug}`, "layout");
    return { ok: true as const };
  } catch (error) {
    return toActionError(error);
  }
}

export async function setTeamArchivedAction(
  slug: string,
  teamId: unknown,
  archived: unknown,
) {
  const parsedId = idSchema.safeParse(teamId);
  const parsedArchived = z.boolean().safeParse(archived);
  if (!parsedId.success || !parsedArchived.success) {
    return { error: "Invalid team archive request." };
  }
  try {
    const { workspace, session } = await teamPermission(slug, "update");
    await setTeamArchived({
      organizationId: workspace.id,
      teamId: parsedId.data,
      archived: parsedArchived.data,
      actorId: session.user.id,
    });
    revalidatePath(`/${workspace.slug}`, "layout");
    return { ok: true as const };
  } catch (error) {
    return toActionError(error);
  }
}

export async function updateTeamCadenceAction(slug: string, values: unknown) {
  const parsed = teamCadenceSchema.safeParse(values);
  if (!parsed.success) return { error: "Choose a valid cadence." };
  try {
    const { workspace, session } = await teamPermission(slug, "update");
    await updateTeamCycleCadence({
      organizationId: workspace.id,
      teamId: parsed.data.teamId,
      cadenceWeeks:
        parsed.data.cadenceWeeks === 0 ? null : parsed.data.cadenceWeeks,
      actorId: session.user.id,
    });
    revalidatePath(`/${workspace.slug}`, "layout");
    return { ok: true as const };
  } catch (error) {
    return toActionError(error);
  }
}

export async function deleteTeamAction(slug: string, teamId: unknown) {
  const parsedId = idSchema.safeParse(teamId);
  if (!parsedId.success) return { error: "Invalid team." };
  const validTeamId = parsedId.data;
  try {
    const { workspace, session } = await teamPermission(slug, "delete");
    // The plugin refuses to remove the session's active team because it does
    // not retire that pointer itself. Clear it first so the invariant the
    // plugin protects stays true; permission, last-team, and issue-count
    // checks still run plugin-side afterward.
    const wasActiveTeam = session.session.activeTeamId === validTeamId;
    if (wasActiveTeam) {
      await auth.api.setActiveTeam({
        headers: await headers(),
        body: { teamId: null },
      });
    }
    try {
      await auth.api.removeTeam({
        headers: await headers(),
        body: { teamId: validTeamId, organizationId: workspace.id },
      });
    } catch (error) {
      if (wasActiveTeam) {
        try {
          await auth.api.setActiveTeam({
            headers: await headers(),
            body: { teamId: validTeamId },
          });
        } catch {
          // Original error remains the honest one.
        }
      }
      throw error;
    }
    revalidatePath(`/${workspace.slug}`, "layout");
    return { ok: true as const };
  } catch (error) {
    return toActionError(error);
  }
}

export async function addTeamMemberAction(slug: string, values: unknown) {
  const parsed = teamMembershipSchema.safeParse(values);
  if (!parsed.success) return { error: "Choose a member to add." };
  try {
    const { workspace, session } = await requireWorkspacePermission(slug, {
      member: ["update"],
    });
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
    revalidatePath(`/${workspace.slug}`, "layout");
    return { ok: true as const };
  } catch (error) {
    return toActionError(error);
  }
}

export async function removeTeamMemberAction(slug: string, values: unknown) {
  const parsed = teamMembershipSchema.safeParse(values);
  if (!parsed.success) return { error: "Choose a member to remove." };
  try {
    const { workspace, session } = await requireWorkspacePermission(slug, {
      member: ["delete"],
    });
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
    revalidatePath(`/${workspace.slug}`, "layout");
    return { ok: true as const };
  } catch (error) {
    return toActionError(error);
  }
}

export async function saveWorkflowStateAction(slug: string, values: unknown) {
  const parsed = workflowStateSchema.safeParse(values);
  if (!parsed.success)
    return { error: "Check the state name, color, and category." };
  try {
    const { workspace, session } = await teamPermission(slug, "update");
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
    revalidatePath(`/${workspace.slug}`, "layout");
    return { ok: true as const };
  } catch (error) {
    return toActionError(error);
  }
}

export async function setDefaultWorkflowStateAction(
  slug: string,
  teamId: unknown,
  stateId: unknown,
) {
  const parsedTeamId = idSchema.safeParse(teamId);
  const parsedStateId = idSchema.safeParse(stateId);
  if (!parsedTeamId.success || !parsedStateId.success) {
    return { error: "Invalid workflow state." };
  }
  try {
    const { workspace, session } = await teamPermission(slug, "update");
    await setDefaultWorkflowState({
      organizationId: workspace.id,
      teamId: parsedTeamId.data,
      stateId: parsedStateId.data,
      actorId: session.user.id,
    });
    revalidatePath(`/${workspace.slug}`, "layout");
    return { ok: true as const };
  } catch (error) {
    return toActionError(error);
  }
}

export async function moveWorkflowStateAction(
  slug: string,
  teamId: unknown,
  stateId: unknown,
  direction: unknown,
) {
  const parsedTeamId = idSchema.safeParse(teamId);
  const parsedStateId = idSchema.safeParse(stateId);
  const parsed = z.enum(["up", "down"]).safeParse(direction);
  if (!parsedTeamId.success || !parsedStateId.success || !parsed.success) {
    return { error: "Invalid move direction." };
  }
  try {
    const { workspace, session } = await teamPermission(slug, "update");
    await moveWorkflowState({
      organizationId: workspace.id,
      teamId: parsedTeamId.data,
      stateId: parsedStateId.data,
      direction: parsed.data,
      actorId: session.user.id,
    });
    revalidatePath(`/${workspace.slug}`, "layout");
    return { ok: true as const };
  } catch (error) {
    return toActionError(error);
  }
}

export async function deleteWorkflowStateAction(
  slug: string,
  teamId: unknown,
  stateId: unknown,
) {
  const parsedTeamId = idSchema.safeParse(teamId);
  const parsedStateId = idSchema.safeParse(stateId);
  if (!parsedTeamId.success || !parsedStateId.success) {
    return { error: "Invalid workflow state." };
  }
  try {
    const { workspace, session } = await teamPermission(slug, "update");
    await deleteWorkflowState({
      organizationId: workspace.id,
      teamId: parsedTeamId.data,
      stateId: parsedStateId.data,
      actorId: session.user.id,
    });
    revalidatePath(`/${workspace.slug}`, "layout");
    return { ok: true as const };
  } catch (error) {
    return toActionError(error);
  }
}
