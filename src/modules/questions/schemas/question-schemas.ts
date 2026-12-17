import { z } from "zod";
import { validateQuestionAnswer } from "../domain/question-rules";

const uuidSchema = z.uuid("Invalid UUID");

export const questionOptionSchema = z.object({
  text: z.string().trim().min(1, "Option text is required").max(1000),
  isCorrect: z.boolean().default(false),
  explanation: z.string().trim().max(2000).optional().nullable(),
});

export const questionTypeSchema = z.enum(["SINGLE_CHOICE", "MULTIPLE_CHOICE", "TRUE_FALSE", "SHORT_ANSWER"]);
export const difficultySchema = z.enum(["EASY", "MEDIUM", "HARD"]);
export const questionStatusSchema = z.enum([
  "DRAFT",
  "PENDING_REVIEW",
  "APPROVED",
  "PUBLISHED",
  "REJECTED",
  "ARCHIVED",
]);

const questionFields = {
  courseId: uuidSchema,
  topicId: uuidSchema.optional().nullable(),
  type: questionTypeSchema.default("SINGLE_CHOICE"),
  difficulty: difficultySchema.default("MEDIUM"),
  text: z.string().trim().min(10, "Question text must be at least 10 characters").max(8000),
  points: z.coerce.number().int().min(1).max(100).default(1),
  timeEstimateSeconds: z.coerce.number().int().min(5).max(3600).optional().nullable(),
  academicYear: z.coerce.number().int().min(1900).max(2200).optional().nullable(),
  sourceId: uuidSchema.optional().nullable(),
  tags: z.array(z.string().trim().min(1).max(40)).max(10).default([]),
  options: z.array(questionOptionSchema).max(10).default([]),
  correctText: z.string().trim().max(2000).optional().nullable(),
  correctBoolean: z.boolean().optional().nullable(),
  explanation: z.string().trim().max(8000).optional().nullable(),
};

function answerIssue(value: {
  type: z.infer<typeof questionTypeSchema>;
  options: Array<z.infer<typeof questionOptionSchema>>;
  correctText?: string | null;
  correctBoolean?: boolean | null;
}) {
  try {
    validateQuestionAnswer(value);
    return null;
  } catch (error) {
    return error instanceof Error ? error.message : "Invalid answer configuration";
  }
}

export const createQuestionSchema = z.object(questionFields).superRefine((value, ctx) => {
  const message = answerIssue(value);
  if (message) ctx.addIssue({ code: "custom", message, path: ["options"] });
});

export const updateQuestionSchema = z
  .object(questionFields)
  .omit({ courseId: true })
  .partial()
  .superRefine((value, ctx) => {
    if (value.options === undefined && value.type === undefined) return;
    const message = answerIssue({
      type: value.type ?? "SINGLE_CHOICE",
      options: value.options ?? [],
      correctText: value.correctText,
      correctBoolean: value.correctBoolean,
    });
    if (message) ctx.addIssue({ code: "custom", message, path: ["options"] });
  });

export const questionListQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  search: z.string().trim().max(160).optional(),
  status: z.enum(["all", "draft", "pending", "approved", "published", "rejected", "archived"]).default("all"),
  type: questionTypeSchema.optional(),
  difficulty: difficultySchema.optional(),
  universityId: uuidSchema.optional(),
  departmentId: uuidSchema.optional(),
  programId: uuidSchema.optional(),
  courseId: uuidSchema.optional(),
  topicId: uuidSchema.optional(),
  sourceId: uuidSchema.optional(),
  tag: z.string().trim().max(40).optional(),
  sort: z.enum(["newest", "oldest", "text", "difficulty"]).default("newest"),
});

export const studentQuestionQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(48).default(12),
  search: z.string().trim().max(160).optional(),
  universityId: uuidSchema.optional(),
  departmentId: uuidSchema.optional(),
  programId: uuidSchema.optional(),
  courseId: uuidSchema.optional(),
  topicId: uuidSchema.optional(),
  difficulty: difficultySchema.optional(),
  type: questionTypeSchema.optional(),
  sort: z.enum(["newest", "text", "difficulty"]).default("newest"),
});

export const questionActionSchema = z.object({
  action: z.enum(["submit", "publish", "unpublish", "archive", "restore"]),
});

export const questionReviewSchema = z.object({
  decision: z.enum(["APPROVE", "REJECT", "REQUEST_CHANGES"]),
  comment: z.string().trim().max(4000).optional().nullable(),
});

export type CreateQuestionInput = z.infer<typeof createQuestionSchema>;
export type UpdateQuestionInput = z.infer<typeof updateQuestionSchema>;
