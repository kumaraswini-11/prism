import { z } from "zod";

import { createWorkspaceSchema } from "@/features/workspace/schemas";
import { INVITABLE_WORKSPACE_ROLES, WORKSPACE_ROLES } from "@/lib/permissions";
import {
  idSchema,
  PASSWORD_MAX_LENGTH,
  passwordPolicySchema,
} from "@/lib/validation";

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
