import type { NotificationType, PlatformSettingType, Prisma, RoleKey, UserStatus } from "@/generated/prisma/client";
import { prisma } from "@/lib/db/prisma";
import { errors } from "@/lib/validation/errors";
import { recordAudit } from "./academic-admin-repository";

// --- Users & Roles ---

export async function listUsers(params: {
  universityScope: string[] | null;
  departmentScope: string[] | null;
  search?: string;
  status: "all" | "ACTIVE" | "PENDING_VERIFICATION" | "SUSPENDED";
  roleKey?: RoleKey;
  page: number;
  limit: number;
}) {
  const scopeFilters: Prisma.UserWhereInput[] = [];
  if (params.universityScope) {
    scopeFilters.push({
      OR: [
        { universityId: { in: params.universityScope } },
        { roles: { some: { universityId: { in: params.universityScope } } } },
        { enrollments: { some: { universityId: { in: params.universityScope } } } },
      ],
    });
  }
  if (params.departmentScope) {
    scopeFilters.push({
      OR: [
        { roles: { some: { departmentId: { in: params.departmentScope } } } },
        { enrollments: { some: { departmentId: { in: params.departmentScope } } } },
      ],
    });
  }
  if (params.roleKey) {
    scopeFilters.push({ roles: { some: { role: { key: params.roleKey } } } });
  }
  if (params.search) {
    scopeFilters.push({
      OR: [
        { email: { contains: params.search, mode: "insensitive" } },
        { name: { contains: params.search, mode: "insensitive" } },
      ],
    });
  }
  const where: Prisma.UserWhereInput = {
    deletedAt: null,
    ...(params.status !== "all" ? { status: params.status } : {}),
    ...(scopeFilters.length > 0 ? { AND: scopeFilters } : {}),
  };
  const scopedRoleWhere: Prisma.UserRoleWhereInput = {
    ...(params.universityScope ? { universityId: { in: params.universityScope } } : {}),
    ...(params.departmentScope ? { departmentId: { in: params.departmentScope } } : {}),
  };

  const [users, total] = await Promise.all([
    prisma.user.findMany({
      where,
      orderBy: { createdAt: "desc" },
      skip: (params.page - 1) * params.limit,
      take: params.limit,
      select: {
        id: true,
        email: true,
        name: true,
        status: true,
        universityId: true,
        lastLoginAt: true,
        createdAt: true,
        university: { select: { id: true, name: true, shortName: true } },
        roles: {
          where: scopedRoleWhere,
          select: {
            id: true,
            universityId: true,
            departmentId: true,
            role: { select: { key: true, name: true, isGlobal: true } },
            university: { select: { shortName: true, name: true } },
            department: { select: { code: true, name: true } },
          },
        },
      },
    }),
    prisma.user.count({ where }),
  ]);
  const items = users.map((user) => ({
    ...user,
    university:
      params.universityScope &&
      user.universityId !== null &&
      !params.universityScope.includes(user.universityId)
        ? null
        : user.university,
  }));
  return { items, total };
}

export async function findUserForAdmin(userId: string) {
  return prisma.user.findFirst({
    where: { id: userId, deletedAt: null },
    select: {
      id: true,
      email: true,
      name: true,
      status: true,
      universityId: true,
      roles: {
        select: {
          id: true,
          universityId: true,
          departmentId: true,
          role: { select: { id: true, key: true, isGlobal: true } },
        },
      },
      enrollments: {
        select: { universityId: true, departmentId: true },
      },
    },
  });
}

export async function updateUserStatus(actorId: string, targetUserId: string, status: UserStatus, universityId?: string | null) {
  return prisma.$transaction(async (tx) => {
    const updated = await tx.user.update({
      where: { id: targetUserId },
      data: {
        status,
        ...(status === "SUSPENDED" ? { sessionInvalidatedAt: new Date() } : {}),
      },
      select: { id: true, email: true, status: true },
    });
    await recordAudit(tx, {
      actorId,
      action: status === "SUSPENDED" ? "SUSPEND" : "RESTORE",
      entityType: "User",
      entityId: targetUserId,
      universityId: universityId ?? null,
      description: `Changed user ${updated.email} status to ${status}`,
    });
    return updated;
  });
}

export async function assignRoleToUser(input: {
  actorId: string;
  targetUserId: string;
  targetEmail: string;
  roleKey: RoleKey;
  universityId: string | null;
  departmentId: string | null;
}) {
  const role = await prisma.role.findUnique({ where: { key: input.roleKey }, select: { id: true, key: true } });
  if (!role) throw errors.notFound(`Role ${input.roleKey} not found`);

  const existing = await prisma.userRole.findFirst({
    where: {
      userId: input.targetUserId,
      roleId: role.id,
      universityId: input.universityId,
      departmentId: input.departmentId,
    },
  });
  if (existing) throw errors.conflict("User already holds this role assignment");

  return prisma.$transaction(async (tx) => {
    const created = await tx.userRole.create({
      data: {
        userId: input.targetUserId,
        roleId: role.id,
        universityId: input.universityId,
        departmentId: input.departmentId,
        assignedById: input.actorId,
      },
      select: { id: true, role: { select: { key: true, name: true } } },
    });
    await recordAudit(tx, {
      actorId: input.actorId,
      action: "ROLE_CHANGE",
      entityType: "UserRole",
      entityId: created.id,
      universityId: input.universityId,
      description: `Assigned ${input.roleKey} to ${input.targetEmail}`,
    });
    return created;
  });
}

export async function revokeUserRole(actorId: string, userRoleId: string, universityId: string | null, description: string) {
  return prisma.$transaction(async (tx) => {
    await tx.userRole.delete({ where: { id: userRoleId } });
    await recordAudit(tx, {
      actorId,
      action: "ROLE_CHANGE",
      entityType: "UserRole",
      entityId: userRoleId,
      universityId,
      description,
    });
    return { removed: true };
  });
}

export async function findUserRoleById(userRoleId: string) {
  return prisma.userRole.findUnique({
    where: { id: userRoleId },
    select: {
      id: true,
      userId: true,
      universityId: true,
      departmentId: true,
      role: { select: { key: true } },
      user: { select: { email: true } },
    },
  });
}

// --- Approvals Queue ---

export async function listPendingApprovals(
  universityScope: string[] | null,
  departmentScope: string[] | null,
  include: { questions: boolean; materials: boolean },
) {
  const uniFilter = universityScope ? { universityId: { in: universityScope } } : {};
  const [questions, materials] = await Promise.all([
    include.questions
      ? prisma.question.findMany({
      where: {
        status: "PENDING_REVIEW",
        deletedAt: null,
        ...uniFilter,
        ...(departmentScope ? { course: { departmentId: { in: departmentScope } } } : {}),
      },
      orderBy: { updatedAt: "asc" },
      take: 30,
      select: {
        id: true,
        text: true,
        type: true,
        difficulty: true,
        universityId: true,
        updatedAt: true,
        course: { select: { code: true, title: true, departmentId: true } },
        university: { select: { name: true, shortName: true } },
        createdBy: { select: { name: true, email: true } },
      },
    })
      : Promise.resolve([]),
    include.materials
      ? prisma.material.findMany({
      where: {
        status: "PENDING_REVIEW",
        deletedAt: null,
        ...uniFilter,
        ...(departmentScope ? { departmentId: { in: departmentScope } } : {}),
      },
      orderBy: { updatedAt: "asc" },
      take: 30,
      select: {
        id: true,
        title: true,
        type: true,
        universityId: true,
        departmentId: true,
        updatedAt: true,
        course: { select: { code: true, title: true } },
        university: { select: { name: true, shortName: true } },
        createdBy: { select: { name: true, email: true } },
      },
    })
      : Promise.resolve([]),
  ]);

  return { questions, materials };
}

// --- Announcements ---

export async function listAnnouncements(universityScope: string[] | null) {
  const where: Prisma.AuditLogWhereInput = {
    entityType: "Announcement",
    ...(universityScope ? { OR: [{ universityId: null }, { universityId: { in: universityScope } }] } : {}),
  };
  return prisma.auditLog.findMany({
    where,
    orderBy: { createdAt: "desc" },
    take: 25,
    select: {
      id: true,
      universityId: true,
      description: true,
      metadata: true,
      createdAt: true,
      actor: { select: { name: true, email: true } },
      university: { select: { name: true, shortName: true } },
    },
  });
}

export async function broadcastAnnouncement(input: {
  actorId: string;
  title: string;
  body: string;
  type: NotificationType;
  universityId: string | null;
}) {
  const targetUsers = await prisma.user.findMany({
    where: {
      status: "ACTIVE",
      deletedAt: null,
      ...(input.universityId
        ? {
            OR: [
              { universityId: input.universityId },
              { enrollments: { some: { universityId: input.universityId } } },
            ],
          }
        : {}),
    },
    select: { id: true },
    take: 500,
  });

  return prisma.$transaction(async (tx) => {
    if (targetUsers.length > 0) {
      await tx.notification.createMany({
        data: targetUsers.map((u) => ({
          userId: u.id,
          universityId: input.universityId,
          type: input.type,
          title: input.title,
          body: input.body,
          data: { kind: "ANNOUNCEMENT" } satisfies Prisma.InputJsonValue,
        })),
      });
    }
    await recordAudit(tx, {
      actorId: input.actorId,
      action: "CREATE",
      entityType: "Announcement",
      universityId: input.universityId,
      description: `Published announcement: ${input.title} (${targetUsers.length} recipients)`,
      metadata: { title: input.title, body: input.body, type: input.type, recipientCount: targetUsers.length },
    });
    return { recipientCount: targetUsers.length, title: input.title };
  });
}

// --- Platform Settings ---

export async function listPlatformSettings() {
  return prisma.platformSetting.findMany({
    orderBy: { key: "asc" },
    select: {
      id: true,
      key: true,
      type: true,
      value: true,
      description: true,
      updatedAt: true,
      updatedBy: { select: { name: true, email: true } },
    },
  });
}

export async function upsertPlatformSetting(
  actorId: string,
  input: { key: string; type: PlatformSettingType; value: string; description?: string | null },
) {
  return prisma.$transaction(async (tx) => {
    const setting = await tx.platformSetting.upsert({
      where: { key: input.key },
      update: {
        type: input.type,
        value: input.value,
        description: input.description ?? null,
        updatedById: actorId,
      },
      create: {
        key: input.key,
        type: input.type,
        value: input.value,
        description: input.description ?? null,
        updatedById: actorId,
      },
    });
    await recordAudit(tx, {
      actorId,
      action: "UPDATE",
      entityType: "PlatformSetting",
      entityId: setting.id,
      description: `Updated setting ${setting.key}`,
    });
    return setting;
  });
}

// --- Audit Logs & Reports ---

export async function listAuditLogs(params: {
  universityScope: string[] | null;
  universityId?: string;
  entityType?: string;
  page: number;
  limit: number;
}) {
  const where: Prisma.AuditLogWhereInput = {
    ...(params.universityId
      ? { universityId: params.universityId }
      : params.universityScope
        ? { universityId: { in: params.universityScope } }
        : {}),
    ...(params.entityType ? { entityType: params.entityType } : {}),
  };

  const [items, total] = await Promise.all([
    prisma.auditLog.findMany({
      where,
      orderBy: { createdAt: "desc" },
      skip: (params.page - 1) * params.limit,
      take: params.limit,
      select: {
        id: true,
        action: true,
        entityType: true,
        entityId: true,
        universityId: true,
        description: true,
        createdAt: true,
        actor: { select: { name: true, email: true } },
        university: { select: { name: true, shortName: true } },
      },
    }),
    prisma.auditLog.count({ where }),
  ]);
  return { items, total };
}

export async function getGovernanceReport(universityScope: string[] | null, departmentScope: string[] | null) {
  const uniWhere = universityScope ? { universityId: { in: universityScope } } : {};
  const deptWhere = departmentScope ? { departmentId: { in: departmentScope } } : {};
  const userScope: Prisma.UserWhereInput[] = [];
  if (universityScope) {
    userScope.push({
      OR: [
        { universityId: { in: universityScope } },
        { roles: { some: { universityId: { in: universityScope } } } },
        { enrollments: { some: { universityId: { in: universityScope } } } },
      ],
    });
  }
  if (departmentScope) {
    userScope.push({
      OR: [
        { roles: { some: { departmentId: { in: departmentScope } } } },
        { enrollments: { some: { departmentId: { in: departmentScope } } } },
      ],
    });
  }

  const [usersByStatus, examsByStatus, questionsByStatus, materialsByStatus, resultAgg] = await Promise.all([
    prisma.user.groupBy({
      by: ["status"],
      where: {
        deletedAt: null,
        ...(userScope.length > 0 ? { AND: userScope } : {}),
      },
      _count: true,
    }),
    prisma.exam.groupBy({
      by: ["status"],
      where: { deletedAt: null, ...uniWhere, ...deptWhere },
      _count: true,
    }),
    prisma.question.groupBy({
      by: ["status"],
      where: {
        deletedAt: null,
        ...uniWhere,
        ...(departmentScope ? { course: { departmentId: { in: departmentScope } } } : {}),
      },
      _count: true,
    }),
    prisma.material.groupBy({
      by: ["status"],
      where: { deletedAt: null, ...uniWhere, ...deptWhere },
      _count: true,
    }),
    prisma.examResult.aggregate({
      where: {
        exam: {
          ...uniWhere,
          ...deptWhere,
        },
      },
      _count: true,
      _avg: { percentage: true },
    }),
  ]);

  return {
    usersByStatus: usersByStatus.map((r) => ({ status: r.status, count: r._count })),
    examsByStatus: examsByStatus.map((r) => ({ status: r.status, count: r._count })),
    questionsByStatus: questionsByStatus.map((r) => ({ status: r.status, count: r._count })),
    materialsByStatus: materialsByStatus.map((r) => ({ status: r.status, count: r._count })),
    results: {
      totalCompleted: resultAgg._count,
      averagePercentage: resultAgg._avg.percentage,
    },
  };
}
