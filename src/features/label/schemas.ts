import { z } from "zod";

import { hexColorSchema, idSchema } from "@/lib/validation";

export const labelSchema = z.object({
  labelId: idSchema.optional(),
  teamId: idSchema.nullable(),
  name: z.string().trim().min(1).max(40),
  color: hexColorSchema,
});
