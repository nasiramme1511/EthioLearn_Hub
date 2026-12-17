import { z } from "zod";

const uuidSchema = z.uuid("Invalid UUID");

const optionalDate = z.preprocess(
  (value) => (value === "" || value === null ? undefined : value),
  z.coerce.date().optional(),
).transform((value) => value ?? null);

export const examListQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  search: z.string().trim().max(160).optional(),
  status: z.enum(["all", "draft", "pending", "published", "archived"]).default("all"),
  universityId: uuidSchema.optional(),
  collegeId: uuidSchema.optional(),
  departmentId: uuidSchema.optional(),
  programId: uuidSchema.optional(),
  courseId: uuidSchema.optional(),
  academicYearId: uuidSchema.optional(),
  category: z.enum(["EXIT", "ENTRANCE", "FRESHMAN"]).optional(),
  sort: z.enum(["newest", "title", "duration", "questions"]).default("newest"),
});

export const createExamSchema = z.object({
  universityId: uuidSchema,
  departmentId: uuidSchema.optional().nullable(),
  courseId: uuidSchema,
  academicYearId: uuidSchema.optional().nullable(),
  category: z.enum(["EXIT", "ENTRANCE", "FRESHMAN"]).default("EXIT"),
  title: z.string().trim().min(4, "Title must be at least 4 characters").max(200),
  description: z.string().trim().max(4000).optional().nullable(),
  instructions: z.string().trim().max(8000).optional().nullable(),
  durationMinutes: z.coerce.number().int().min(1).max(600).default(45),
  passMarkPercent: z.coerce.number().int().min(0).max(100).optional().nullable(),
  maxAttempts: z.coerce.number().int().min(1).max(100).optional().nullable(),
  retakeCooldownHours: z.coerce.number().int().min(0).max(8760).optional().nullable(),
  isPremium: z.boolean().default(false),
  accessPolicy: z.enum(["PUBLIC", "ENROLLED", "SUBSCRIPTION", "INVITE_ONLY"]).default("PUBLIC"),
  startsAt: optionalDate,
  endsAt: optionalDate,
});

export const updateExamSchema = createExamSchema.omit({ universityId: true }).partial();

export const examStatusActionSchema = z.object({
  action: z.enum(["submit", "publish", "unpublish", "archive", "restore"]),
});

export const examQuestionAddSchema = z.object({
  questionId: uuidSchema,
  points: z.coerce.number().int().min(1).max(100).optional(),
  position: z.coerce.number().int().min(0).max(10000).optional(),
});

export const examQuestionUpdateSchema = z
  .object({
    points: z.coerce.number().int().min(1).max(100).optional(),
    position: z.coerce.number().int().min(0).max(10000).optional(),
  })
  .refine((value) => value.points !== undefined || value.position !== undefined, {
    message: "Provide points or position",
  });

export const examQuestionReorderSchema = z.object({
  items: z
    .array(
      z.object({
        examQuestionId: uuidSchema,
        position: z.coerce.number().int().min(0).max(10000),
      }),
    )
    .min(1),
});

export type CreateExamInput = z.infer<typeof createExamSchema>;
export type UpdateExamInput = z.infer<typeof updateExamSchema>;
