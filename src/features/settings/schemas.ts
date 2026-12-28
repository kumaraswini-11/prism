import { z } from "zod";

import { createWorkspaceSchema } from "@/features/workspace/schemas";
import { INVITABLE_WORKSPACE_ROLES, WORKSPACE_ROLES } from "@/lib/permissions";
import { TEAM_CADENCE_WEEKS } from "@/lib/team-settings";
import {
  hexColorSchema,
  idSchema,
  PASSWORD_MAX_LENGTH,
  passwordPolicySchema,
} from "@/lib/validation";
import { CONFIGURABLE_WORKFLOW_CATEGORY_VALUES } from "@/lib/workflow-categories";

export const updateWorkspaceSchema = createWorkspaceSchema;

export const memberRoleSchema = z.object({
  memberId: idSchema,
  role: z.enum(WORKSPACE_ROLES),
});

export const resendInvitationSchema = z.object({
  invitationId: idSchema,
  email: z.email().optional(),
  role: z.enum(INVITABLE_WORKSPACE_ROLES).optional(),
});

export const teamNameSchema = z.object({
  teamId: idSchema,
  name: z.string().trim().min(2).max(50),
});

export const teamKeySchema = z.object({
  teamId: idSchema,
  key: z
    .string()
    .trim()
    .regex(/^[A-Za-z][A-Za-z0-9]{0,6}$/),
});

export const teamCadenceSchema = z.object({
  teamId: idSchema,
  cadenceWeeks: z.union([
    z.literal(0),
    ...TEAM_CADENCE_WEEKS.map((weeks) => z.literal(weeks)),
  ]),
});

export const teamMembershipSchema = z.object({
  teamId: idSchema,
  userId: idSchema,
});

export const labelSchema = z.object({
  labelId: idSchema.optional(),
  teamId: idSchema.nullable(),
  name: z.string().trim().min(1).max(40),
  color: hexColorSchema,
});

export const workflowStateSchema = z.object({
  stateId: idSchema.optional(),
  teamId: idSchema,
  name: z.string().trim().min(1).max(40),
  color: hexColorSchema,
  category: z.enum(CONFIGURABLE_WORKFLOW_CATEGORY_VALUES),
});

export const profileSchema = z.object({
  name: z.string().trim().min(1).max(80),
});

export const changePasswordSchema = z
  .object({
    currentPassword: z
      .string()
      .min(1, "Enter your current password.")
      .max(PASSWORD_MAX_LENGTH),
    newPassword: passwordPolicySchema,
    confirmNewPassword: z
      .string()
      .min(1, "Confirm your new password.")
      .max(PASSWORD_MAX_LENGTH),
  })
  .refine((values) => values.newPassword === values.confirmNewPassword, {
    message: "New passwords do not match.",
    path: ["confirmNewPassword"],
  });

export const reauthenticateSchema = z.object({
  password: z.string().min(1).max(PASSWORD_MAX_LENGTH),
});
