import { z } from "zod";

const uuidSchema = z.string().uuid("Invalid UUID");

export const materialTypeValues = [
  "TEXTBOOK",
  "CHAPTER_NOTES",
  "LECTURE",
  "SUMMARY",
  "PAST_EXAM",
  "REFERENCE",
  "OTHER",
] as const;

export const materialStatusValues = [
  "DRAFT",
  "PENDING_REVIEW",
  "APPROVED",
  "PUBLISHED",
  "REJECTED",
  "ARCHIVED",
] as const;

export const materialListQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(48).default(12),
  search: z.string().trim().max(120).optional(),
  type: z.enum(materialTypeValues).optional(),
  category: z.enum(["EXIT", "ENTRANCE", "FRESHMAN"]).optional(),
  universityId: uuidSchema.optional(),
  departmentId: uuidSchema.optional(),
  programId: uuidSchema.optional(),
  courseId: uuidSchema.optional(),
  academicYear: z.coerce.number().int().min(1900).max(2200).optional(),
  isPremium: z.enum(["all", "free", "premium"]).default("all"),
});

export const adminMaterialQuerySchema = materialListQuerySchema.extend({
  status: z.enum(["all", ...materialStatusValues]).default("all"),
});

export const createMaterialSchema = z.object({
  universityId: uuidSchema,
  departmentId: uuidSchema.optional().nullable(),
  courseId: uuidSchema.optional().nullable(),
  title: z.string().trim().min(2).max(200),
  description: z.string().trim().max(2000).optional().nullable(),
  type: z.enum(materialTypeValues).default("CHAPTER_NOTES"),
  category: z.enum(["EXIT", "ENTRANCE", "FRESHMAN"]).default("EXIT"),
  academicYear: z.coerce.number().int().min(1900).max(2200).optional().nullable(),
  isPremium: z.boolean().default(false),
});

export const updateMaterialSchema = createMaterialSchema.omit({ universityId: true }).partial();

export const materialStatusSchema = z.object({
  status: z.enum(materialStatusValues),
});
