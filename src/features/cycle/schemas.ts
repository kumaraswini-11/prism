import { z } from "zod";

// yyyy-mm-dd — the schema stores dates, never datetimes, and the input type
// is HTML date. Validation of ordering happens in the data layer where both
// values are certain.
const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Use a valid date.");

export const createCycleSchema = z.object({
  teamId: z.string().min(1),
  name: z.string().trim().max(40).optional(),
  startsOn: isoDate,
  endsOn: isoDate,
});

export type CreateCycleValues = z.infer<typeof createCycleSchema>;

export const updateCycleSchema = z.object({
  cycleId: z.string().min(1),
  name: z.string().trim().max(40).optional(),
  startsOn: isoDate.optional(),
  endsOn: isoDate.optional(),
});

export type UpdateCycleValues = z.infer<typeof updateCycleSchema>;
