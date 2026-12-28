import { z } from "zod";

import {
  idSchema,
  isoDateSchema,
  orderKeySchema,
  savedViewQuerySchema,
} from "@/lib/validation";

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
    .trim()
    .min(1, "Title is required")
    .max(255, "Title must be at most 255 characters"),
  description: z.string().max(20000).optional(),
  teamId: idSchema,
  stateId: idSchema.optional(),
  priority: z.number().int().min(0).max(4).optional(),
  estimate: estimateSchema,
  assigneeId: idSchema.nullable().optional(),
  projectId: idSchema.nullable().optional(),
  cycleId: idSchema.optional().nullable(),
  parentId: idSchema.nullable().optional(),
  dueDate: isoDateSchema.nullable().optional().or(z.literal("")),
  labelIds: z.array(idSchema).max(20).optional(),
});

export const updateIssueSchema = createIssueSchema
  .omit({ teamId: true, parentId: true })
  .partial()
  .extend({
    issueId: idSchema,
  });

export const createCommentSchema = z.object({
  issueId: idSchema,
  body: z
    .string()
    .trim()
    .min(1, "A comment cannot be empty")
    .max(10000, "Comment is too long"),
});

export const reorderIssueSchema = z.object({
  issueId: idSchema,
  stateId: idSchema,
  beforeKey: orderKeySchema.nullable(),
  afterKey: orderKeySchema.nullable(),
});

export const searchIssuesQuerySchema = z.string().trim().max(200);

export const saveViewSchema = z.object({
  teamId: idSchema,
  name: z.string().trim().min(1).max(60),
  query: savedViewQuerySchema,
});

export type CreateIssueValues = z.infer<typeof createIssueSchema>;
export type UpdateIssueValues = z.infer<typeof updateIssueSchema>;
export type CreateCommentValues = z.infer<typeof createCommentSchema>;
export type ReorderIssueValues = z.infer<typeof reorderIssueSchema>;
