import type { ExamCategoryKey, MaterialStatus, MaterialType, Prisma } from "@/generated/prisma/client";
import { prisma } from "@/lib/db/prisma";

const materialInclude = {
  university: { select: { id: true, name: true, shortName: true } },
  department: { select: { id: true, name: true, code: true } },
  course: { select: { id: true, code: true, title: true } },
  files: {
    where: { status: "UPLOADED" },
    orderBy: { version: "desc" },
    take: 1,
    select: {
      id: true,
      fileName: true,
      mimeType: true,
      sizeBytes: true,
      storageKey: true,
      checksum: true,
      version: true,
      createdAt: true,
    },
  },
} as const satisfies Prisma.MaterialInclude;

export type MaterialRecord = Prisma.MaterialGetPayload<{ include: typeof materialInclude }>;

export interface MaterialFilters {
  universityId?: string;
  departmentId?: string;
  programId?: string;
  courseId?: string;
  type?: MaterialType;
  category?: ExamCategoryKey;
  academicYear?: number;
  search?: string;
  isPremium?: "all" | "free" | "premium";
  page: number;
  limit: number;
}

export async function listPublishedMaterials(filters: MaterialFilters) {
  const where: Prisma.MaterialWhereInput = {
    status: "PUBLISHED",
    deletedAt: null,
    ...(filters.universityId ? { universityId: filters.universityId } : {}),
    ...(filters.departmentId ? { departmentId: filters.departmentId } : {}),
    ...(filters.courseId ? { courseId: filters.courseId } : {}),
    ...(filters.programId
      ? { course: { programCourses: { some: { programId: filters.programId } } } }
      : {}),
    ...(filters.type ? { type: filters.type } : {}),
    ...(filters.category ? { category: filters.category } : {}),
    ...(filters.academicYear ? { academicYear: filters.academicYear } : {}),
    ...(filters.isPremium === "free" ? { isPremium: false } : filters.isPremium === "premium" ? { isPremium: true } : {}),
    ...(filters.search
      ? {
          OR: [
            { title: { contains: filters.search, mode: "insensitive" } },
            { description: { contains: filters.search, mode: "insensitive" } },
            { course: { title: { contains: filters.search, mode: "insensitive" } } },
            { course: { code: { contains: filters.search, mode: "insensitive" } } },
          ],
        }
      : {}),
  };

  const [items, total] = await Promise.all([
    prisma.material.findMany({
      where,
      include: materialInclude,
      orderBy: [{ publishedAt: "desc" }, { createdAt: "desc" }],
      skip: (filters.page - 1) * filters.limit,
      take: filters.limit,
    }),
    prisma.material.count({ where }),
  ]);

  return { items, total };
}

export async function findPublishedMaterialById(id: string) {
  return prisma.material.findFirst({
    where: { id, status: "PUBLISHED", deletedAt: null },
    include: materialInclude,
  });
}

export async function getMaterialFilterOptions() {
  const [universities, departments, programs, courses] = await Promise.all([
    prisma.university.findMany({
      where: { isActive: true, deletedAt: null },
      select: { id: true, name: true, shortName: true },
      orderBy: { name: "asc" },
    }),
    prisma.department.findMany({
      where: { isActive: true, deletedAt: null },
      select: { id: true, universityId: true, name: true, code: true },
      orderBy: { name: "asc" },
    }),
    prisma.program.findMany({
      where: { isActive: true, deletedAt: null },
      select: { id: true, departmentId: true, name: true, code: true },
      orderBy: { name: "asc" },
    }),
    prisma.course.findMany({
      where: { isActive: true, deletedAt: null },
      select: { id: true, universityId: true, departmentId: true, code: true, title: true },
      orderBy: { code: "asc" },
    }),
  ]);
  return { universities, departments, programs, courses };
}

export async function findBookmarkForMaterial(userId: string, materialId: string) {
  return prisma.bookmark.findFirst({
    where: { userId, targetType: "MATERIAL", materialId },
    select: { id: true },
  });
}

export async function toggleBookmarkForMaterial(userId: string, materialId: string, universityId: string) {
  const existing = await findBookmarkForMaterial(userId, materialId);
  if (existing) {
    await prisma.bookmark.delete({ where: { id: existing.id } });
    return { bookmarked: false };
  }
  await prisma.$transaction(async (tx) => {
    await tx.bookmark.create({
      data: { userId, universityId, targetType: "MATERIAL", materialId },
    });
    await tx.learningActivity.create({
      data: {
        userId,
        universityId,
        type: "BOOKMARK_CREATED",
        entityType: "Material",
        entityId: materialId,
      },
    });
  });
  return { bookmarked: true };
}

export async function recordMaterialRead(
  userId: string,
  materialId: string,
  universityId: string,
  action: "preview" | "download",
  fileName: string,
) {
  await prisma.learningActivity.create({
    data: {
      userId,
      universityId,
      type: "MATERIAL_READ",
      entityType: "Material",
      entityId: materialId,
      metadata: { action, fileName } satisfies Prisma.InputJsonValue,
    },
  });
}

export async function listMaterialDownloadHistory(userId: string, limit = 15) {
  return prisma.learningActivity.findMany({
    where: { userId, type: "MATERIAL_READ", entityType: "Material" },
    select: { id: true, entityId: true, metadata: true, occurredAt: true },
    orderBy: { occurredAt: "desc" },
    take: limit,
  });
}

// --- Admin ---

export async function listAdminMaterials(params: {
  universityScope: string[] | null;
  departmentScope: string[] | null;
  status: "all" | MaterialStatus;
  search?: string;
  page: number;
  limit: number;
}) {
  const where: Prisma.MaterialWhereInput = {
    deletedAt: null,
    ...(params.status !== "all" ? { status: params.status } : {}),
    ...(params.universityScope ? { universityId: { in: params.universityScope } } : {}),
    ...(params.departmentScope ? { departmentId: { in: params.departmentScope } } : {}),
    ...(params.search
      ? {
          OR: [
            { title: { contains: params.search, mode: "insensitive" } },
            { description: { contains: params.search, mode: "insensitive" } },
          ],
        }
      : {}),
  };

  const [items, total] = await Promise.all([
    prisma.material.findMany({
      where,
      include: materialInclude,
      orderBy: { updatedAt: "desc" },
      skip: (params.page - 1) * params.limit,
      take: params.limit,
    }),
    prisma.material.count({ where }),
  ]);
  return { items, total };
}

export async function findAdminMaterialById(id: string) {
  return prisma.material.findFirst({
    where: { id, deletedAt: null },
    include: materialInclude,
  });
}

export async function createMaterial(
  actorId: string,
  data: {
    universityId: string;
    departmentId?: string | null;
    courseId?: string | null;
    title: string;
    description?: string | null;
    type: MaterialType;
    category: ExamCategoryKey;
    academicYear?: number | null;
    isPremium: boolean;
  },
) {
  return prisma.$transaction(async (tx) => {
    const created = await tx.material.create({
      data: {
        universityId: data.universityId,
        departmentId: data.departmentId ?? null,
        courseId: data.courseId ?? null,
        title: data.title,
        description: data.description ?? null,
        type: data.type,
        category: data.category,
        academicYear: data.academicYear ?? null,
        isPremium: data.isPremium,
        status: "DRAFT",
        createdById: actorId,
      },
      include: materialInclude,
    });
    await tx.auditLog.create({
      data: {
        actorId,
        action: "CREATE",
        entityType: "Material",
        entityId: created.id,
        universityId: created.universityId,
        description: `Created material ${created.title}`,
      },
    });
    return created;
  });
}

export async function updateMaterialStatus(actorId: string, id: string, universityId: string, status: MaterialStatus) {
  return prisma.$transaction(async (tx) => {
    const updated = await tx.material.update({
      where: { id },
      data: {
        status,
        ...(status === "PUBLISHED" ? { publishedAt: new Date(), approvedById: actorId } : {}),
      },
      include: materialInclude,
    });
    await tx.auditLog.create({
      data: {
        actorId,
        action: status === "PUBLISHED" ? "APPROVE" : "UPDATE",
        entityType: "Material",
        entityId: updated.id,
        universityId,
        description: `Updated material ${updated.title} status to ${status}`,
      },
    });
    return updated;
  });
}

export async function getNextFileVersion(materialId: string) {
  const latest = await prisma.materialFile.findFirst({
    where: { materialId },
    orderBy: { version: "desc" },
    select: { version: true },
  });
  return (latest?.version ?? 0) + 1;
}

export async function createMaterialFileRecord(input: {
  materialId: string;
  fileName: string;
  mimeType: string;
  sizeBytes: number;
  storageKey: string;
  checksum: string;
  version: number;
  uploadedById: string;
}) {
  return prisma.materialFile.create({
    data: {
      materialId: input.materialId,
      fileName: input.fileName,
      mimeType: input.mimeType,
      sizeBytes: input.sizeBytes,
      storageKey: input.storageKey,
      checksum: input.checksum,
      version: input.version,
      status: "UPLOADED",
      uploadedById: input.uploadedById,
    },
  });
}
