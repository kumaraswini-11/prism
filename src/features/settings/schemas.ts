import { z } from "zod";

import { createWorkspaceSchema } from "@/features/workspace/schemas";
import { INVITABLE_WORKSPACE_ROLES, WORKSPACE_ROLES } from "@/lib/permissions";
import { TEAM_CADENCE_WEEKS } from "@/lib/team-settings";
import { CONFIGURABLE_WORKFLOW_CATEGORY_VALUES } from "@/lib/workflow-categories";

export const updateWorkspaceSchema = createWorkspaceSchema;

export const memberRoleSchema = z.object({
  memberId: z.string().min(1),
  role: z.enum(WORKSPACE_ROLES),
});

export const resendInvitationSchema = z.object({
  invitationId: z.string().min(1),
  email: z.email(),
  role: z.enum(INVITABLE_WORKSPACE_ROLES),
});

export const teamNameSchema = z.object({
  teamId: z.string().min(1),
  name: z.string().trim().min(2).max(50),
});

export const teamKeySchema = z.object({
  teamId: z.string().min(1),
  key: z
    .string()
    .trim()
    .regex(/^[A-Za-z][A-Za-z0-9]{0,6}$/),
});

export const teamCadenceSchema = z.object({
  teamId: z.string().min(1),
  cadenceWeeks: z.union([
    z.literal(0),
    ...TEAM_CADENCE_WEEKS.map((weeks) => z.literal(weeks)),
  ]),
});

export const teamMembershipSchema = z.object({
  teamId: z.string().min(1),
  userId: z.string().min(1),
});

export const labelSchema = z.object({
  labelId: z.string().optional(),
  teamId: z.string().nullable(),
  name: z.string().trim().min(1).max(40),
  color: z.string().regex(/^#[0-9A-Fa-f]{6}$/),
});

export const workflowStateSchema = z.object({
  stateId: z.string().optional(),
  teamId: z.string().min(1),
  name: z.string().trim().min(1).max(40),
  color: z.string().regex(/^#[0-9A-Fa-f]{6}$/),
  category: z.enum(CONFIGURABLE_WORKFLOW_CATEGORY_VALUES),
});

export const profileSchema = z.object({
  name: z.string().trim().min(1).max(80),
});

export const changePasswordSchema = z
  .object({
    currentPassword: z.string().min(1, "Enter your current password."),
    newPassword: z.string().min(8, "Use at least 8 characters."),
    confirmNewPassword: z.string().min(1, "Confirm your new password."),
  })
  .refine((values) => values.newPassword === values.confirmNewPassword, {
    message: "New passwords do not match.",
    path: ["confirmNewPassword"],
  });

export const reauthenticateSchema = z.object({
  password: z.string().min(1),
});
