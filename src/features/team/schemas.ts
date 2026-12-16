import { z } from "zod";

import {
  type EntityColorName,
  type EntityIconName,
  isEntityColor,
  isEntityIcon,
} from "@/lib/entity-icon";

// Closed-world validated against the entity-icon vocabulary — same contract
// as the project schemas; the valid sets live once in lib/entity-icon.ts and
// each feature composes its own zod (feature schemas never import sideways).
const entityIconSchema = z
  .custom<EntityIconName>(
    (value) => typeof value === "string" && isEntityIcon(value),
    "Choose an icon from the set",
  )
  .nullable()
  .optional();
const entityColorSchema = z
  .custom<EntityColorName>(
    (value) => typeof value === "string" && isEntityColor(value),
    "Choose a color from the set",
  )
  .nullable()
  .optional();

export const createTeamSchema = z.object({
  name: z
    .string()
    .min(2, "Team name must be at least 2 characters")
    .max(50, "Team name must be at most 50 characters"),
  icon: entityIconSchema,
  color: entityColorSchema,
});

export type CreateTeamValues = z.infer<typeof createTeamSchema>;
