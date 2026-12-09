import { z } from "zod";

export const createProjectSchema = z.object({
  name: z
    .string()
    .min(1, "Project name is required")
    .max(80, "Project name must be at most 80 characters"),
  description: z.string().max(2000).optional(),
  // YYYY-MM-DD from a date input; empty means no target.
  targetDate: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "Enter a valid date")
    .optional()
    .or(z.literal("")),
});

export type CreateProjectValues = z.infer<typeof createProjectSchema>;
