import { z } from "zod";

import { PROJECT_HEALTH_VALUES } from "@/lib/project-health";
import { PROJECT_STATUS_VALUES } from "@/lib/project-status";
import {
  entityColorSchema,
  entityIconSchema,
  idSchema,
  isoDateSchema,
} from "@/lib/validation";

export { entityColorSchema, entityIconSchema };

export const projectNameSchema = z
  .string()
  .trim()
  .min(1, "Project name is required")
  .max(80, "Project name must be at most 80 characters");

export const projectDescriptionSchema = z
  .string()
  .max(2000, "Description must be at most 2000 characters");

export const projectDateSchema = isoDateSchema;

export const createProjectSchema = z.object({
  name: projectNameSchema,
  description: projectDescriptionSchema.optional(),
  icon: entityIconSchema,
  color: entityColorSchema,
  // YYYY-MM-DD from a date input; empty means no target.
  targetDate: projectDateSchema.optional().or(z.literal("")),
});

export type CreateProjectValues = z.infer<typeof createProjectSchema>;

const optionalDate = projectDateSchema.optional().or(z.literal(""));

// Edit-form shape — inputs are controlled strings, so empty means "clear"
// and the submit mapping ("" → null) is the form's job, not the schema's.
export const editProjectSchema = z.object({
  name: projectNameSchema,
  description: projectDescriptionSchema.optional(),
  icon: entityIconSchema,
  color: entityColorSchema,
  status: z.enum(PROJECT_STATUS_VALUES),
  leadId: z.string(),
  startDate: optionalDate,
  targetDate: optionalDate,
});

export type EditProjectValues = z.infer<typeof editProjectSchema>;

export const updateProjectSchema = z.object({
  projectId: idSchema,
  name: projectNameSchema.optional(),
  description: projectDescriptionSchema.nullish(),
  icon: entityIconSchema,
  color: entityColorSchema,
  status: z.enum(PROJECT_STATUS_VALUES).optional(),
  leadId: idSchema.nullish(),
  startDate: projectDateSchema.nullish(),
  targetDate: projectDateSchema.nullish(),
});

export const createProjectUpdateSchema = z.object({
  projectId: idSchema,
  health: z.enum(PROJECT_HEALTH_VALUES),
  body: z.string().trim().min(1).max(10000),
});
