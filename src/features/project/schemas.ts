import { z } from "zod";

import { PROJECT_STATUS_VALUES } from "@/lib/project-status";

export const projectNameSchema = z
  .string()
  .min(1, "Project name is required")
  .max(80, "Project name must be at most 80 characters");

export const projectDescriptionSchema = z
  .string()
  .max(2000, "Description must be at most 2000 characters");

export const projectDateSchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "Enter a valid date")
  .refine((value) => {
    const year = Number(value.slice(0, 4));
    const month = Number(value.slice(5, 7));
    const day = Number(value.slice(8, 10));
    const leap = year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0);
    const monthLengths = [
      31,
      leap ? 29 : 28,
      31,
      30,
      31,
      30,
      31,
      31,
      30,
      31,
      30,
      31,
    ] as const;
    return day >= 1 && day <= (monthLengths[month - 1] ?? 0);
  }, "Enter a valid date");

export const createProjectSchema = z.object({
  name: projectNameSchema,
  description: projectDescriptionSchema.optional(),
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
  status: z.enum(PROJECT_STATUS_VALUES),
  leadId: z.string(),
  startDate: optionalDate,
  targetDate: optionalDate,
});

export type EditProjectValues = z.infer<typeof editProjectSchema>;
