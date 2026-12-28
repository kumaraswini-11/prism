import { z } from "zod";

import { entityColorSchema, entityIconSchema } from "@/lib/validation";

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
