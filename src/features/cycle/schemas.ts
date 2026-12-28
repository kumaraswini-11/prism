import { z } from "zod";

import { idSchema, isoDateSchema } from "@/lib/validation";

// yyyy-mm-dd — the schema stores dates, never datetimes, and the input type
// is HTML date. Calendar validity is checked here; ordering is verified in
// the data layer where both values are certain.
const isoDate = isoDateSchema;

export const createCycleSchema = z.object({
  teamId: idSchema,
  name: z.string().trim().max(40).optional(),
  startsOn: isoDate,
  endsOn: isoDate,
});

export type CreateCycleValues = z.infer<typeof createCycleSchema>;

export const updateCycleSchema = z.object({
  cycleId: idSchema,
  name: z.string().trim().max(40).optional(),
  startsOn: isoDate.optional(),
  endsOn: isoDate.optional(),
});

export type UpdateCycleValues = z.infer<typeof updateCycleSchema>;
