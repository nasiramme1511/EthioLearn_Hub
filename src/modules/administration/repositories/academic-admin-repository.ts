import { Prisma, type AuditAction, type ExamCategoryKey, type RoleKey } from "@/generated/prisma/client";
import { prisma } from "@/lib/db/prisma";
import { errors } from "@/lib/validation/errors";

function handleUniqueError(error: unknown, message: string): never {
  if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
    throw errors.conflict(message);
  }
  throw error;
}

function statusFilter(status: "all" | "active" | "inactive") {
  if (status === "active") return { isActive: true };
  if (status === "inactive") return { isActive: false };
  return {};
}

export async function recordAudit(
  tx: Prisma.TransactionClient | typeof prisma,
  input: {
    actorId: string;
    action: AuditAction;
    entityType: string;
    entityId?: string | null;
    universityId?: string | null;
    description: string;
    metadata?: Prisma.InputJsonValue;
  },
) {
  await tx.auditLog.create({
    data: {
      actorId: input.actorId,
      action: input.action,
      entityType: input.entityType,
      entityId: input.entityId ?? null,
      universityId: input.universityId ?? null,
      description: input.description,
      metadata: input.metadata,
    },
  });
}

export async function getOverviewStats(universityScope: string[] | null, departmentScope: string[] | null) {
  const uniWhere: Prisma.UniversityWhereInput = {
    deletedAt: null,
    ...(universityScope ? { id: { in: universityScope } } : {}),
  };
  const scopedUni = universityScope ? { universityId: { in: universityScope } } : {};
  const scopedDept = departmentScope ? { departmentId: { in: departmentScope } } : {};

  const [universities, colleges, departments, programs, courses, topics, recentAudit] = await Promise.all([
    prisma.university.count({ where: uniWhere }),
    prisma.college.count({
      where: {
        deletedAt: null,
        ...scopedUni,
        ...(departmentScope ? { departments: { some: { id: { in: departmentScope }, deletedAt: null } } } : {}),
      },
    }),
    prisma.department.count({
      where: {
        deletedAt: null,
        ...scopedUni,
        ...(departmentScope ? { id: { in: departmentScope } } : {}),
      },
    }),
    prisma.program.count({ where: { deletedAt: null, ...scopedUni, ...scopedDept } }),
    prisma.course.count({ where: { deletedAt: null, ...scopedUni, ...scopedDept } }),
    prisma.topic.count({
      where: {
        deletedAt: null,
        ...scopedUni,
        ...(departmentScope ? { course: { departmentId: { in: departmentScope } } } : {}),
      },
    }),
    departmentScope === null
      ? prisma.auditLog.findMany({
      where: { ...scopedUni },
      orderBy: { createdAt: "desc" },
      take: 10,
      select: {
        id: true,
        action: true,
        entityType: true,
        entityId: true,
        description: true,
        createdAt: true,
        actor: { select: { id: true, name: true, email: true } },
      },
    })
      : Promise.resolve([]),
  ]);

  return {
    counts: { universities, colleges, departments, programs, courses, topics },
    recentAudit,
  };
}

// --- Universities ---

export async function listUniversities(params: {
  universityScope: string[] | null;
  search?: string;
  status: "all" | "active" | "inactive";
  page: number;
  limit: number;
}) {
  const where: Prisma.UniversityWhereInput = {
    deletedAt: null,
    ...statusFilter(params.status),
    ...(params.universityScope ? { id: { in: params.universityScope } } : {}),
    ...(params.search
      ? {
          OR: [
            { name: { contains: params.search, mode: "insensitive" } },
            { shortName: { contains: params.search, mode: "insensitive" } },
            { city: { contains: params.search, mode: "insensitive" } },
          ],
        }
      : {}),
  };

  const [items, total] = await Promise.all([
    prisma.university.findMany({
      where,
      orderBy: { name: "asc" },
      skip: (params.page - 1) * params.limit,
      take: params.limit,
      include: { _count: { select: { colleges: true, departments: true, courses: true, exams: true } } },
    }),
    prisma.university.count({ where }),
  ]);
  return { items, total };
}

export async function findUniversityById(id: string) {
  return prisma.university.findFirst({
    where: { id, deletedAt: null },
    include: {
      colleges: {
        where: { deletedAt: null },
        orderBy: { name: "asc" },
        include: { _count: { select: { departments: true } } },
      },
      userRoles: {
        where: { role: { key: "UNIVERSITY_ADMIN" } },
        select: {
          id: true,
          createdAt: true,
          user: { select: { id: true, name: true, email: true, status: true } },
          role: { select: { key: true, name: true } },
        },
      },
      _count: { select: { colleges: true, departments: true, programs: true, courses: true, exams: true } },
    },
  });
}

export async function createUniversity(
  actorId: string,
  data: {
    name: string;
    shortName?: string | null;
    description?: string | null;
    city?: string | null;
    region?: string | null;
    website?: string | null;
    isActive: boolean;
  },
) {
  try {
    return await prisma.$transaction(async (tx) => {
      const created = await tx.university.create({
        data: {
          name: data.name,
          shortName: data.shortName ?? null,
          description: data.description ?? null,
          city: data.city ?? null,
          region: data.region ?? null,
          website: data.website || null,
          isActive: data.isActive,
        },
      });
      await recordAudit(tx, {
        actorId,
        action: "CREATE",
        entityType: "University",
        entityId: created.id,
        universityId: created.id,
        description: `Created university ${created.name}`,
      });
      return created;
    });
  } catch (error) {
    handleUniqueError(error, "A university with this name already exists");
  }
}

export async function updateUniversity(
  actorId: string,
  id: string,
  data: Partial<{
    name: string;
    shortName: string | null;
    description: string | null;
    city: string | null;
    region: string | null;
    website: string | null;
    isActive: boolean;
  }>,
) {
  try {
    return await prisma.$transaction(async (tx) => {
      const updated = await tx.university.update({
        where: { id },
        data: {
          ...(data.name !== undefined ? { name: data.name } : {}),
          ...(data.shortName !== undefined ? { shortName: data.shortName } : {}),
          ...(data.description !== undefined ? { description: data.description } : {}),
          ...(data.city !== undefined ? { city: data.city } : {}),
          ...(data.region !== undefined ? { region: data.region } : {}),
          ...(data.website !== undefined ? { website: data.website || null } : {}),
          ...(data.isActive !== undefined ? { isActive: data.isActive } : {}),
        },
      });
      await recordAudit(tx, {
        actorId,
        action: "UPDATE",
        entityType: "University",
        entityId: updated.id,
        universityId: updated.id,
        description: `Updated university ${updated.name}`,
      });
      return updated;
    });
  } catch (error) {
    handleUniqueError(error, "A university with this name already exists");
  }
}

export async function assignUniversityRole(
  actorId: string,
  universityId: string,
  email: string,
  roleKey: RoleKey,
) {
  const [user, role] = await Promise.all([
    prisma.user.findFirst({ where: { email, deletedAt: null }, select: { id: true, email: true, name: true } }),
    prisma.role.findUnique({ where: { key: roleKey }, select: { id: true, key: true } }),
  ]);
  if (!user) throw errors.notFound("User with this email was not found");
  if (!role) throw errors.notFound(`Role ${roleKey} is not configured`);

  const existing = await prisma.userRole.findFirst({
    where: { userId: user.id, roleId: role.id, universityId, departmentId: null },
  });
  if (existing) throw errors.conflict("User already holds this university role");

  return prisma.$transaction(async (tx) => {
    const assignment = await tx.userRole.create({
      data: { userId: user.id, roleId: role.id, universityId, assignedById: actorId },
      select: {
        id: true,
        createdAt: true,
        user: { select: { id: true, name: true, email: true, status: true } },
        role: { select: { key: true, name: true } },
      },
    });
    await recordAudit(tx, {
      actorId,
      action: "ROLE_CHANGE",
      entityType: "UserRole",
      entityId: assignment.id,
      universityId,
      description: `Assigned ${roleKey} to ${user.email}`,
    });
    return assignment;
  });
}

// --- Colleges ---

export async function listColleges(params: {
  universityScope: string[] | null;
  departmentScope: string[] | null;
  universityId?: string;
  search?: string;
  status: "all" | "active" | "inactive";
  page: number;
  limit: number;
}) {
  const where: Prisma.CollegeWhereInput = {
    deletedAt: null,
    ...statusFilter(params.status),
    ...(params.universityId
      ? { universityId: params.universityId }
      : params.universityScope
        ? { universityId: { in: params.universityScope } }
        : {}),
    ...(params.departmentScope
      ? { departments: { some: { id: { in: params.departmentScope }, deletedAt: null } } }
      : {}),
    ...(params.search
      ? {
          OR: [
            { name: { contains: params.search, mode: "insensitive" } },
            { code: { contains: params.search, mode: "insensitive" } },
          ],
        }
      : {}),
  };

  const [items, total] = await Promise.all([
    prisma.college.findMany({
      where,
      orderBy: [{ university: { name: "asc" } }, { name: "asc" }],
      skip: (params.page - 1) * params.limit,
      take: params.limit,
      include: {
        university: { select: { id: true, name: true, shortName: true } },
        _count: { select: { departments: true } },
      },
    }),
    prisma.college.count({ where }),
  ]);
  return { items, total };
}

export async function findCollegeById(id: string) {
  return prisma.college.findFirst({
    where: { id, deletedAt: null },
    include: {
      university: { select: { id: true, name: true, shortName: true } },
      departments: {
        where: { deletedAt: null },
        orderBy: { name: "asc" },
        include: { _count: { select: { programs: true, courses: true } } },
      },
      _count: { select: { departments: true } },
    },
  });
}

export async function createCollege(
  actorId: string,
  data: { universityId: string; name: string; code: string; description?: string | null; isActive: boolean },
) {
  try {
    return await prisma.$transaction(async (tx) => {
      const created = await tx.college.create({
        data: {
          universityId: data.universityId,
          name: data.name,
          code: data.code,
          description: data.description ?? null,
          isActive: data.isActive,
        },
        include: { university: { select: { id: true, name: true, shortName: true } } },
      });
      await recordAudit(tx, {
        actorId,
        action: "CREATE",
        entityType: "College",
        entityId: created.id,
        universityId: created.universityId,
        description: `Created college ${created.code} (${created.name})`,
      });
      return created;
    });
  } catch (error) {
    handleUniqueError(error, "A college with this code already exists in this university");
  }
}

export async function updateCollege(
  actorId: string,
  id: string,
  universityId: string,
  data: Partial<{ name: string; code: string; description: string | null; isActive: boolean }>,
) {
  try {
    return await prisma.$transaction(async (tx) => {
      const updated = await tx.college.update({
        where: { id },
        data: {
          ...(data.name !== undefined ? { name: data.name } : {}),
          ...(data.code !== undefined ? { code: data.code } : {}),
          ...(data.description !== undefined ? { description: data.description } : {}),
          ...(data.isActive !== undefined ? { isActive: data.isActive } : {}),
        },
      });
      await recordAudit(tx, {
        actorId,
        action: "UPDATE",
        entityType: "College",
        entityId: updated.id,
        universityId,
        description: `Updated college ${updated.code} (${updated.name})`,
      });
      return updated;
    });
  } catch (error) {
    handleUniqueError(error, "A college with this code already exists in this university");
  }
}

// --- Departments ---

export async function listDepartments(params: {
  universityScope: string[] | null;
  departmentScope: string[] | null;
  universityId?: string;
  collegeId?: string;
  search?: string;
  status: "all" | "active" | "inactive";
  page: number;
  limit: number;
}) {
  const where: Prisma.DepartmentWhereInput = {
    deletedAt: null,
    ...statusFilter(params.status),
    ...(params.universityId
      ? { universityId: params.universityId }
      : params.universityScope
        ? { universityId: { in: params.universityScope } }
        : {}),
    ...(params.departmentScope ? { id: { in: params.departmentScope } } : {}),
    ...(params.collegeId ? { collegeId: params.collegeId } : {}),
    ...(params.search
      ? {
          OR: [
            { name: { contains: params.search, mode: "insensitive" } },
            { code: { contains: params.search, mode: "insensitive" } },
          ],
        }
      : {}),
  };

  const [items, total] = await Promise.all([
    prisma.department.findMany({
      where,
      orderBy: [{ university: { name: "asc" } }, { name: "asc" }],
      skip: (params.page - 1) * params.limit,
      take: params.limit,
      include: {
        university: { select: { id: true, name: true, shortName: true } },
        college: { select: { id: true, name: true, code: true } },
        _count: { select: { programs: true, courses: true, exams: true } },
      },
    }),
    prisma.department.count({ where }),
  ]);
  return { items, total };
}

export async function findDepartmentById(id: string) {
  return prisma.department.findFirst({
    where: { id, deletedAt: null },
    include: {
      university: { select: { id: true, name: true, shortName: true } },
      college: { select: { id: true, name: true, code: true } },
      programs: {
        where: { deletedAt: null },
        orderBy: { name: "asc" },
        include: { _count: { select: { programCourses: true } } },
      },
      courses: {
        where: { deletedAt: null },
        orderBy: { code: "asc" },
        include: { _count: { select: { topics: true } } },
      },
      userRoles: {
        where: { role: { key: { in: ["DEPARTMENT_ADMIN", "CONTENT_MANAGER"] } } },
        select: {
          id: true,
          createdAt: true,
          user: { select: { id: true, name: true, email: true, status: true } },
          role: { select: { key: true, name: true } },
        },
      },
      _count: { select: { programs: true, courses: true, exams: true } },
    },
  });
}

export async function createDepartment(
  actorId: string,
  data: {
    universityId: string;
    collegeId: string;
    name: string;
    code: string;
    description?: string | null;
    isActive: boolean;
  },
) {
  try {
    return await prisma.$transaction(async (tx) => {
      const created = await tx.department.create({
        data: {
          universityId: data.universityId,
          collegeId: data.collegeId,
          name: data.name,
          code: data.code,
          description: data.description ?? null,
          isActive: data.isActive,
        },
        include: {
          university: { select: { id: true, name: true, shortName: true } },
          college: { select: { id: true, name: true, code: true } },
        },
      });
      await recordAudit(tx, {
        actorId,
        action: "CREATE",
        entityType: "Department",
        entityId: created.id,
        universityId: created.universityId,
        description: `Created department ${created.code} (${created.name})`,
      });
      return created;
    });
  } catch (error) {
    handleUniqueError(error, "A department with this code already exists in this college");
  }
}

export async function updateDepartment(
  actorId: string,
  id: string,
  universityId: string,
  data: Partial<{ collegeId: string; name: string; code: string; description: string | null; isActive: boolean }>,
) {
  try {
    return await prisma.$transaction(async (tx) => {
      const updated = await tx.department.update({
        where: { id },
        data: {
          ...(data.collegeId !== undefined ? { collegeId: data.collegeId } : {}),
          ...(data.name !== undefined ? { name: data.name } : {}),
          ...(data.code !== undefined ? { code: data.code } : {}),
          ...(data.description !== undefined ? { description: data.description } : {}),
          ...(data.isActive !== undefined ? { isActive: data.isActive } : {}),
        },
      });
      await recordAudit(tx, {
        actorId,
        action: "UPDATE",
        entityType: "Department",
        entityId: updated.id,
        universityId,
        description: `Updated department ${updated.code} (${updated.name})`,
      });
      return updated;
    });
  } catch (error) {
    handleUniqueError(error, "A department with this code already exists in this college");
  }
}

export async function assignDepartmentRole(
  actorId: string,
  universityId: string,
  departmentId: string,
  email: string,
  roleKey: "DEPARTMENT_ADMIN" | "CONTENT_MANAGER",
) {
  const [user, role] = await Promise.all([
    prisma.user.findFirst({ where: { email, deletedAt: null }, select: { id: true, email: true, name: true } }),
    prisma.role.findUnique({ where: { key: roleKey }, select: { id: true, key: true } }),
  ]);
  if (!user) throw errors.notFound("User with this email was not found");
  if (!role) throw errors.notFound(`Role ${roleKey} is not configured`);

  const existing = await prisma.userRole.findFirst({
    where: { userId: user.id, roleId: role.id, universityId, departmentId },
  });
  if (existing) throw errors.conflict("User already holds this department role");

  return prisma.$transaction(async (tx) => {
    const assignment = await tx.userRole.create({
      data: { userId: user.id, roleId: role.id, universityId, departmentId, assignedById: actorId },
      select: {
        id: true,
        createdAt: true,
        user: { select: { id: true, name: true, email: true, status: true } },
        role: { select: { key: true, name: true } },
      },
    });
    await recordAudit(tx, {
      actorId,
      action: "ROLE_CHANGE",
      entityType: "UserRole",
      entityId: assignment.id,
      universityId,
      description: `Assigned ${roleKey} for department ${departmentId} to ${user.email}`,
    });
    return assignment;
  });
}

// --- Programs ---

export async function listPrograms(params: {
  universityScope: string[] | null;
  departmentScope: string[] | null;
  universityId?: string;
  departmentId?: string;
  search?: string;
  status: "all" | "active" | "inactive";
  page: number;
  limit: number;
}) {
  const where: Prisma.ProgramWhereInput = {
    deletedAt: null,
    ...statusFilter(params.status),
    ...(params.universityId
      ? { universityId: params.universityId }
      : params.universityScope
        ? { universityId: { in: params.universityScope } }
        : {}),
    ...(params.departmentId
      ? { departmentId: params.departmentId }
      : params.departmentScope
        ? { departmentId: { in: params.departmentScope } }
        : {}),
    ...(params.search
      ? {
          OR: [
            { name: { contains: params.search, mode: "insensitive" } },
            { code: { contains: params.search, mode: "insensitive" } },
          ],
        }
      : {}),
  };

  const [items, total] = await Promise.all([
    prisma.program.findMany({
      where,
      orderBy: [{ university: { name: "asc" } }, { name: "asc" }],
      skip: (params.page - 1) * params.limit,
      take: params.limit,
      include: {
        university: { select: { id: true, name: true, shortName: true } },
        department: { select: { id: true, name: true, code: true } },
        _count: { select: { programCourses: true, enrollments: true } },
      },
    }),
    prisma.program.count({ where }),
  ]);
  return { items, total };
}

export async function findProgramById(id: string) {
  return prisma.program.findFirst({
    where: { id, deletedAt: null },
    include: {
      university: { select: { id: true, name: true, shortName: true } },
      department: { select: { id: true, name: true, code: true, collegeId: true } },
      programCourses: {
        include: {
          course: {
            select: { id: true, code: true, title: true, creditHours: true, category: true, isActive: true },
          },
        },
      },
      _count: { select: { programCourses: true, enrollments: true } },
    },
  });
}

export async function createProgram(
  actorId: string,
  data: {
    universityId: string;
    departmentId: string;
    name: string;
    code: string;
    description?: string | null;
    durationYears: number;
    isActive: boolean;
  },
) {
  try {
    return await prisma.$transaction(async (tx) => {
      const created = await tx.program.create({
        data: {
          universityId: data.universityId,
          departmentId: data.departmentId,
          name: data.name,
          code: data.code,
          description: data.description ?? null,
          durationYears: data.durationYears,
          isActive: data.isActive,
        },
        include: {
          university: { select: { id: true, name: true, shortName: true } },
          department: { select: { id: true, name: true, code: true } },
        },
      });
      await recordAudit(tx, {
        actorId,
        action: "CREATE",
        entityType: "Program",
        entityId: created.id,
        universityId: created.universityId,
        description: `Created program ${created.code} (${created.name})`,
      });
      return created;
    });
  } catch (error) {
    handleUniqueError(error, "A program with this code already exists in this department");
  }
}

export async function updateProgram(
  actorId: string,
  id: string,
  universityId: string,
  data: Partial<{
    departmentId: string;
    name: string;
    code: string;
    description: string | null;
    durationYears: number;
    isActive: boolean;
  }>,
) {
  try {
    return await prisma.$transaction(async (tx) => {
      const updated = await tx.program.update({
        where: { id },
        data: {
          ...(data.departmentId !== undefined ? { departmentId: data.departmentId } : {}),
          ...(data.name !== undefined ? { name: data.name } : {}),
          ...(data.code !== undefined ? { code: data.code } : {}),
          ...(data.description !== undefined ? { description: data.description } : {}),
          ...(data.durationYears !== undefined ? { durationYears: data.durationYears } : {}),
          ...(data.isActive !== undefined ? { isActive: data.isActive } : {}),
        },
      });
      await recordAudit(tx, {
        actorId,
        action: "UPDATE",
        entityType: "Program",
        entityId: updated.id,
        universityId,
        description: `Updated program ${updated.code} (${updated.name})`,
      });
      return updated;
    });
  } catch (error) {
    handleUniqueError(error, "A program with this code already exists in this department");
  }
}

// --- Courses ---

export async function listCourses(params: {
  universityScope: string[] | null;
  departmentScope: string[] | null;
  universityId?: string;
  departmentId?: string;
  programId?: string;
  category?: ExamCategoryKey;
  search?: string;
  status: "all" | "active" | "inactive";
  page: number;
  limit: number;
}) {
  const where: Prisma.CourseWhereInput = {
    deletedAt: null,
    ...statusFilter(params.status),
    ...(params.universityId
      ? { universityId: params.universityId }
      : params.universityScope
        ? { universityId: { in: params.universityScope } }
        : {}),
    ...(params.departmentId
      ? { departmentId: params.departmentId }
      : params.departmentScope
        ? { departmentId: { in: params.departmentScope } }
        : {}),
    ...(params.programId ? { programCourses: { some: { programId: params.programId } } } : {}),
    ...(params.category ? { category: params.category } : {}),
    ...(params.search
      ? {
          OR: [
            { title: { contains: params.search, mode: "insensitive" } },
            { code: { contains: params.search, mode: "insensitive" } },
          ],
        }
      : {}),
  };

  const [items, total] = await Promise.all([
    prisma.course.findMany({
      where,
      orderBy: [{ university: { name: "asc" } }, { code: "asc" }],
      skip: (params.page - 1) * params.limit,
      take: params.limit,
      include: {
        university: { select: { id: true, name: true, shortName: true } },
        department: { select: { id: true, name: true, code: true } },
        _count: { select: { topics: true, questions: true, exams: true } },
      },
    }),
    prisma.course.count({ where }),
  ]);
  return { items, total };
}

export async function findCourseById(id: string) {
  return prisma.course.findFirst({
    where: { id, deletedAt: null },
    include: {
      university: { select: { id: true, name: true, shortName: true } },
      department: { select: { id: true, name: true, code: true } },
      programCourses: {
        include: { program: { select: { id: true, name: true, code: true } } },
      },
      topics: {
        where: { deletedAt: null },
        orderBy: [{ position: "asc" }, { name: "asc" }],
        include: { _count: { select: { questions: true } } },
      },
      _count: { select: { topics: true, questions: true, exams: true } },
    },
  });
}

export async function findProgramsByIds(ids: string[]) {
  if (ids.length === 0) return [];
  return prisma.program.findMany({
    where: { id: { in: ids }, deletedAt: null },
    select: { id: true, universityId: true, departmentId: true },
  });
}

export async function createCourse(
  actorId: string,
  data: {
    universityId: string;
    departmentId?: string | null;
    code: string;
    title: string;
    description?: string | null;
    creditHours: number;
    level?: number | null;
    isFreshman: boolean;
    category: ExamCategoryKey;
    programIds: string[];
    isActive: boolean;
  },
) {
  try {
    return await prisma.$transaction(async (tx) => {
      const created = await tx.course.create({
        data: {
          universityId: data.universityId,
          departmentId: data.departmentId ?? null,
          code: data.code,
          title: data.title,
          description: data.description ?? null,
          creditHours: data.creditHours,
          level: data.level ?? null,
          isFreshman: data.isFreshman,
          category: data.category,
          isActive: data.isActive,
          ...(data.programIds.length > 0
            ? { programCourses: { create: data.programIds.map((programId) => ({ programId })) } }
            : {}),
        },
        include: {
          university: { select: { id: true, name: true, shortName: true } },
          department: { select: { id: true, name: true, code: true } },
        },
      });
      await recordAudit(tx, {
        actorId,
        action: "CREATE",
        entityType: "Course",
        entityId: created.id,
        universityId: created.universityId,
        description: `Created course ${created.code} (${created.title})`,
      });
      return created;
    });
  } catch (error) {
    handleUniqueError(error, "A course with this code already exists in this university");
  }
}

export async function updateCourse(
  actorId: string,
  id: string,
  universityId: string,
  data: Partial<{
    departmentId: string | null;
    code: string;
    title: string;
    description: string | null;
    creditHours: number;
    level: number | null;
    isFreshman: boolean;
    category: ExamCategoryKey;
    programIds: string[];
    isActive: boolean;
  }>,
) {
  try {
    return await prisma.$transaction(async (tx) => {
      if (data.programIds !== undefined) {
        await tx.programCourse.deleteMany({ where: { courseId: id } });
        if (data.programIds.length > 0) {
          await tx.programCourse.createMany({
            data: data.programIds.map((programId) => ({ courseId: id, programId })),
          });
        }
      }
      const updated = await tx.course.update({
        where: { id },
        data: {
          ...(data.departmentId !== undefined ? { departmentId: data.departmentId } : {}),
          ...(data.code !== undefined ? { code: data.code } : {}),
          ...(data.title !== undefined ? { title: data.title } : {}),
          ...(data.description !== undefined ? { description: data.description } : {}),
          ...(data.creditHours !== undefined ? { creditHours: data.creditHours } : {}),
          ...(data.level !== undefined ? { level: data.level } : {}),
          ...(data.isFreshman !== undefined ? { isFreshman: data.isFreshman } : {}),
          ...(data.category !== undefined ? { category: data.category } : {}),
          ...(data.isActive !== undefined ? { isActive: data.isActive } : {}),
        },
      });
      await recordAudit(tx, {
        actorId,
        action: "UPDATE",
        entityType: "Course",
        entityId: updated.id,
        universityId,
        description: `Updated course ${updated.code} (${updated.title})`,
      });
      return updated;
    });
  } catch (error) {
    handleUniqueError(error, "A course with this code already exists in this university");
  }
}

// --- Topics ---

export async function listTopics(params: {
  universityScope: string[] | null;
  departmentScope: string[] | null;
  universityId?: string;
  courseId?: string;
  search?: string;
  status: "all" | "active" | "inactive";
  page: number;
  limit: number;
}) {
  const where: Prisma.TopicWhereInput = {
    deletedAt: null,
    ...statusFilter(params.status),
    ...(params.universityId
      ? { universityId: params.universityId }
      : params.universityScope
        ? { universityId: { in: params.universityScope } }
        : {}),
    ...(params.departmentScope ? { course: { departmentId: { in: params.departmentScope } } } : {}),
    ...(params.courseId ? { courseId: params.courseId } : {}),
    ...(params.search
      ? {
          OR: [
            { name: { contains: params.search, mode: "insensitive" } },
            { description: { contains: params.search, mode: "insensitive" } },
          ],
        }
      : {}),
  };

  const [items, total] = await Promise.all([
    prisma.topic.findMany({
      where,
      orderBy: [{ course: { code: "asc" } }, { position: "asc" }, { name: "asc" }],
      skip: (params.page - 1) * params.limit,
      take: params.limit,
      include: {
        university: { select: { id: true, name: true, shortName: true } },
        course: { select: { id: true, code: true, title: true, departmentId: true } },
        parent: { select: { id: true, name: true } },
        _count: { select: { questions: true, children: true } },
      },
    }),
    prisma.topic.count({ where }),
  ]);
  return { items, total };
}

export async function findTopicById(id: string) {
  return prisma.topic.findFirst({
    where: { id, deletedAt: null },
    include: {
      university: { select: { id: true, name: true, shortName: true } },
      course: { select: { id: true, code: true, title: true, universityId: true, departmentId: true } },
      parent: { select: { id: true, name: true, courseId: true } },
      children: {
        where: { deletedAt: null },
        orderBy: [{ position: "asc" }, { name: "asc" }],
        select: { id: true, name: true, position: true, isActive: true },
      },
      _count: { select: { questions: true, children: true } },
    },
  });
}

export async function createTopic(
  actorId: string,
  data: {
    universityId: string;
    courseId: string;
    parentId?: string | null;
    name: string;
    description?: string | null;
    position: number;
    isActive: boolean;
  },
) {
  try {
    return await prisma.$transaction(async (tx) => {
      const created = await tx.topic.create({
        data: {
          universityId: data.universityId,
          courseId: data.courseId,
          parentId: data.parentId ?? null,
          name: data.name,
          description: data.description ?? null,
          position: data.position,
          isActive: data.isActive,
        },
        include: { course: { select: { id: true, code: true, title: true } } },
      });
      await recordAudit(tx, {
        actorId,
        action: "CREATE",
        entityType: "Topic",
        entityId: created.id,
        universityId: created.universityId,
        description: `Created topic ${created.name} in ${created.course.code}`,
      });
      return created;
    });
  } catch (error) {
    handleUniqueError(error, "A topic with this name already exists in this course");
  }
}

export async function updateTopic(
  actorId: string,
  id: string,
  universityId: string,
  data: Partial<{
    parentId: string | null;
    name: string;
    description: string | null;
    position: number;
    isActive: boolean;
  }>,
) {
  try {
    return await prisma.$transaction(async (tx) => {
      const updated = await tx.topic.update({
        where: { id },
        data: {
          ...(data.parentId !== undefined ? { parentId: data.parentId } : {}),
          ...(data.name !== undefined ? { name: data.name } : {}),
          ...(data.description !== undefined ? { description: data.description } : {}),
          ...(data.position !== undefined ? { position: data.position } : {}),
          ...(data.isActive !== undefined ? { isActive: data.isActive } : {}),
        },
      });
      await recordAudit(tx, {
        actorId,
        action: "UPDATE",
        entityType: "Topic",
        entityId: updated.id,
        universityId,
        description: `Updated topic ${updated.name}`,
      });
      return updated;
    });
  } catch (error) {
    handleUniqueError(error, "A topic with this name already exists in this course");
  }
}
