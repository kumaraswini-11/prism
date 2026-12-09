import { z } from "zod";

// The v1 fixed Fibonacci scale (D6). Zero is the unset sentinel the picker
// uses for "no estimate" — it never reaches the database.
export const ESTIMATE_SCALE = [1, 2, 3, 5, 8] as const;

const estimateSchema = z
  .number()
  .int()
  .refine((value) => (ESTIMATE_SCALE as readonly number[]).includes(value), {
    message: "Estimate must be a point on the team's scale",
  })
  .nullable()
  .optional();

export const createIssueSchema = z.object({
  title: z
    .string()
    .min(1, "Title is required")
    .max(255, "Title must be at most 255 characters"),
  description: z.string().max(20000).optional(),
  teamId: z.string().min(1),
  stateId: z.string().optional(),
  priority: z.number().int().min(0).max(4).optional(),
  estimate: estimateSchema,
  assigneeId: z.string().nullable().optional(),
  projectId: z.string().nullable().optional(),
  cycleId: z.string().optional().nullable(),
  parentId: z.string().nullable().optional(),
  dueDate: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "Enter a valid date")
    .nullable()
    .optional()
    .or(z.literal("")),
  labelIds: z.array(z.string()).max(20).optional(),
});

export const updateIssueSchema = createIssueSchema
  .omit({ teamId: true, parentId: true })
  .partial()
  .extend({
    issueId: z.string().min(1),
  });

export const createCommentSchema = z.object({
  issueId: z.string().min(1),
  body: z
    .string()
    .min(1, "A comment cannot be empty")
    .max(10000, "Comment is too long"),
});

export type CreateIssueValues = z.infer<typeof createIssueSchema>;
export type UpdateIssueValues = z.infer<typeof updateIssueSchema>;
export type CreateCommentValues = z.infer<typeof createCommentSchema>;
