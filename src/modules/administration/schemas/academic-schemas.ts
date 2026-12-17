import { z } from "zod";

const uuidSchema = z.string().uuid("Invalid UUID");
const codeSchema = z
  .string()
  .trim()
  .min(2, "Code must be at least 2 characters")
  .max(32, "Code must be at most 32 characters")
  .transform((val) => val.toUpperCase());

export const adminListQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  search: z.string().trim().max(120).optional(),
  status: z.enum(["all", "active", "inactive"]).default("all"),
  universityId: uuidSchema.optional(),
  collegeId: uuidSchema.optional(),
  departmentId: uuidSchema.optional(),
  programId: uuidSchema.optional(),
  courseId: uuidSchema.optional(),
  category: z.enum(["EXIT", "ENTRANCE", "FRESHMAN"]).optional(),
});

export const createUniversitySchema = z.object({
  name: z.string().trim().min(2).max(160),
  shortName: z.string().trim().min(2).max(32).optional().nullable(),
  description: z.string().trim().max(2000).optional().nullable(),
  city: z.string().trim().max(80).optional().nullable(),
  region: z.string().trim().max(80).optional().nullable(),
  website: z.string().trim().url("Must be a valid URL").optional().nullable().or(z.literal("")),
  isActive: z.boolean().default(true),
});

export const updateUniversitySchema = createUniversitySchema.partial();

export const createCollegeSchema = z.object({
  universityId: uuidSchema,
  name: z.string().trim().min(2).max(160),
  code: codeSchema,
  description: z.string().trim().max(2000).optional().nullable(),
  isActive: z.boolean().default(true),
});

export const updateCollegeSchema = createCollegeSchema.omit({ universityId: true }).partial();

export const createDepartmentSchema = z.object({
  universityId: uuidSchema,
  collegeId: uuidSchema,
  name: z.string().trim().min(2).max(160),
  code: codeSchema,
  description: z.string().trim().max(2000).optional().nullable(),
  isActive: z.boolean().default(true),
});

export const updateDepartmentSchema = createDepartmentSchema.omit({ universityId: true }).partial();

export const createProgramSchema = z.object({
  universityId: uuidSchema,
  departmentId: uuidSchema,
  name: z.string().trim().min(2).max(160),
  code: codeSchema,
  description: z.string().trim().max(2000).optional().nullable(),
  durationYears: z.coerce.number().int().min(1).max(8).default(4),
  isActive: z.boolean().default(true),
});

export const updateProgramSchema = createProgramSchema.omit({ universityId: true }).partial();

export const createCourseSchema = z.object({
  universityId: uuidSchema,
  departmentId: uuidSchema.optional().nullable(),
  code: codeSchema,
  title: z.string().trim().min(2).max(180),
  description: z.string().trim().max(2000).optional().nullable(),
  creditHours: z.coerce.number().int().min(1).max(12).default(3),
  level: z.coerce.number().int().min(1).max(7).optional().nullable(),
  isFreshman: z.boolean().default(false),
  category: z.enum(["EXIT", "ENTRANCE", "FRESHMAN"]).default("EXIT"),
  programIds: z.array(uuidSchema).default([]),
  isActive: z.boolean().default(true),
});

export const updateCourseSchema = createCourseSchema.omit({ universityId: true }).partial();

export const createTopicSchema = z.object({
  courseId: uuidSchema,
  parentId: uuidSchema.optional().nullable(),
  name: z.string().trim().min(2).max(160),
  description: z.string().trim().max(2000).optional().nullable(),
  position: z.coerce.number().int().min(0).max(10000).default(0),
  isActive: z.boolean().default(true),
});

export const updateTopicSchema = createTopicSchema.omit({ courseId: true }).partial();

export const statusToggleSchema = z.object({
  isActive: z.boolean(),
});

export const assignUniversityAdminSchema = z.object({
  email: z.email().transform((val) => val.toLowerCase()),
});

export const assignDepartmentRoleSchema = z.object({
  email: z.email().transform((val) => val.toLowerCase()),
  roleKey: z.enum(["DEPARTMENT_ADMIN", "CONTENT_MANAGER"]),
});
