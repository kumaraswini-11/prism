import { z } from "zod";

import { TEAM_CADENCE_WEEKS } from "@/lib/team-settings";
import {
  entityColorSchema,
  entityIconSchema,
  hexColorSchema,
  idSchema,
} from "@/lib/validation";
import { CONFIGURABLE_WORKFLOW_CATEGORY_VALUES } from "@/lib/workflow-categories";

export const createTeamSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, "Team name must be at least 2 characters")
    .max(50, "Team name must be at most 50 characters"),
  icon: entityIconSchema,
  color: entityColorSchema,
});

export type CreateTeamValues = z.infer<typeof createTeamSchema>;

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

export const teamIdentitySchema = z.object({
  teamId: idSchema,
  icon: entityIconSchema,
  color: entityColorSchema,
});

export const archiveFlagSchema = z.boolean();

export const workflowMoveDirectionSchema = z.enum(["up", "down"]);

export const teamMembershipSchema = z.object({
  teamId: idSchema,
  userId: idSchema,
});

export const workflowStateSchema = z.object({
  stateId: idSchema.optional(),
  teamId: idSchema,
  name: z.string().trim().min(1).max(40),
  color: hexColorSchema,
  category: z.enum(CONFIGURABLE_WORKFLOW_CATEGORY_VALUES),
});
