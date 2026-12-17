import { z } from "zod";

const uuidSchema = z.string().uuid("Invalid UUID");

export const userListQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  search: z.string().trim().max(120).optional(),
  status: z.enum(["all", "ACTIVE", "PENDING_VERIFICATION", "SUSPENDED"]).default("all"),
  roleKey: z
    .enum([
      "SUPER_ADMIN",
      "ADMIN",
      "UNIVERSITY_ADMIN",
      "DEPARTMENT_ADMIN",
      "CONTENT_MANAGER",
      "QUESTION_REVIEWER",
      "EXAM_MANAGER",
      "SUPPORT_AGENT",
      "STUDENT",
    ])
    .optional(),
});

export const updateUserStatusSchema = z.object({
  status: z.enum(["ACTIVE", "SUSPENDED"]),
});

export const assignUserRoleSchema = z.object({
  roleKey: z.enum([
    "SUPER_ADMIN",
    "ADMIN",
    "UNIVERSITY_ADMIN",
    "DEPARTMENT_ADMIN",
    "CONTENT_MANAGER",
    "QUESTION_REVIEWER",
    "EXAM_MANAGER",
    "SUPPORT_AGENT",
    "STUDENT",
  ]),
  universityId: uuidSchema.optional().nullable(),
  departmentId: uuidSchema.optional().nullable(),
});

export const approvalDecisionSchema = z.object({
  entityType: z.enum(["question", "material"]),
  entityId: uuidSchema,
  decision: z.enum(["APPROVE", "REJECT"]),
  comment: z.string().trim().max(1000).optional(),
});

export const createAnnouncementSchema = z.object({
  title: z.string().trim().min(3).max(160),
  body: z.string().trim().min(5).max(2000),
  type: z.enum(["INFO", "SUCCESS", "WARNING", "EXAM_REMINDER", "SYSTEM"]).default("INFO"),
  universityId: uuidSchema.optional().nullable(),
});

export const upsertSettingSchema = z.object({
  key: z
    .string()
    .trim()
    .min(2)
    .max(80)
    .regex(/^[a-z0-9_.-]+$/i, "Key must contain only letters, numbers, dots, underscores, or hyphens"),
  type: z.enum(["STRING", "NUMBER", "BOOLEAN", "JSON"]).default("STRING"),
  value: z.string().max(4000),
  description: z.string().trim().max(500).optional().nullable(),
});

export const auditLogQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(25),
  entityType: z.string().trim().max(60).optional(),
  universityId: uuidSchema.optional(),
});
