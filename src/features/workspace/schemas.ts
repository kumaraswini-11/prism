import { z } from "zod";

import { INVITABLE_WORKSPACE_ROLES } from "@/lib/permissions";

// Static routes win over [workspaceSlug] in the router, so a workspace
// claiming one of these slugs would either shadow or break real routes.
// This list must grow whenever a root-level static route is added.
export const RESERVED_SLUGS = [
  "api",
  "sign-in",
  "sign-up",
  "forgot-password",
  "reset-password",
  "accept-invitation",
  "onboarding",
  "home",
  "inbox",
  "my-work",
  "search",
  "settings",
  "two-factor",
  "new",
] as const;

export const createWorkspaceSchema = z.object({
  name: z
    .string()
    .min(2, "Workspace name must be at least 2 characters")
    .max(60, "Workspace name must be at most 60 characters"),
  slug: z
    .string()
    .min(2, "Slug must be at least 2 characters")
    .max(40, "Slug must be at most 40 characters")
    .regex(
      /^[a-z0-9]+(?:-[a-z0-9]+)*$/,
      "Lowercase letters, numbers, and hyphens only",
    )
    .refine((slug) => !RESERVED_SLUGS.includes(slug as never), {
      message: "This slug is reserved",
    }),
});

export type CreateWorkspaceValues = z.infer<typeof createWorkspaceSchema>;

export const inviteMemberSchema = z.object({
  email: z.email("Enter a valid email address"),
  role: z.enum(INVITABLE_WORKSPACE_ROLES),
  // The team the invitee lands in on acceptance. Optional in the schema
  // because a workspace with zero teams must still be able to invite —
  // the plugin treats a missing teamId as "no team yet".
  teamId: z.string().optional(),
});

export type InviteMemberValues = z.infer<typeof inviteMemberSchema>;
