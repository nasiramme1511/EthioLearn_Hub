import { Prisma, type ExamCategoryKey, type ExamStatus } from "@/generated/prisma/client";
import { prisma } from "@/lib/db/prisma";
import { errors } from "@/lib/validation/errors";
import { normalizeQuestionOrder } from "../domain/exam-rules";

export interface ExamAdminFilters {
  universityScope: string[] | null;
  departmentScope: string[] | null;
  universityId?: string;
  collegeId?: string;
  departmentId?: string;
  programId?: string;
  courseId?: string;
  academicYearId?: string;
  category?: ExamCategoryKey;
  status: "all" | "draft" | "pending" | "published" | "archived";
  search?: string;
  sort: "newest" | "title" | "duration" | "questions";
  page: number;
  limit: number;
}

const statusMap: Record<Exclude<ExamAdminFilters["status"], "all">, ExamStatus> = {
  draft: "DRAFT",
  pending: "PENDING_REVIEW",
  published: "PUBLISHED",
  archived: "ARCHIVED",
};

function examAdminWhere(filters: ExamAdminFilters): Prisma.ExamWhereInput {
  const courseFilter: Prisma.CourseWhereInput = {};
  if (filters.programId) courseFilter.programCourses = { some: { programId: filters.programId } };
  const departmentFilter: Prisma.DepartmentWhereInput = {};
  if (filters.collegeId) departmentFilter.collegeId = filters.collegeId;

  return {
    deletedAt: null,
    ...(filters.universityScope ? { universityId: { in: filters.universityScope } } : {}),
    ...(filters.universityId ? { universityId: filters.universityId } : {}),
    ...(filters.departmentScope ? { departmentId: { in: filters.departmentScope } } : {}),
    ...(filters.departmentId ? { departmentId: filters.departmentId } : {}),
    ...(Object.keys(departmentFilter).length > 0 ? { department: departmentFilter } : {}),
    ...(Object.keys(courseFilter).length > 0 ? { course: courseFilter } : {}),
    ...(filters.courseId ? { courseId: filters.courseId } : {}),
    ...(filters.academicYearId ? { academicYearId: filters.academicYearId } : {}),
    ...(filters.category ? { category: filters.category } : {}),
    ...(filters.status !== "all" ? { status: statusMap[filters.status] } : {}),
    ...(filters.search
      ? {
          OR: [
            { title: { contains: filters.search, mode: "insensitive" as const } },
            { description: { contains: filters.search, mode: "insensitive" as const } },
            { course: { title: { contains: filters.search, mode: "insensitive" as const } } },
            { course: { code: { contains: filters.search, mode: "insensitive" as const } } },
            { university: { name: { contains: filters.search, mode: "insensitive" as const } } },
            { department: { name: { contains: filters.search, mode: "insensitive" as const } } },
          ],
        }
      : {}),
  };
}

function examAdminOrderBy(sort: ExamAdminFilters["sort"]): Prisma.ExamOrderByWithRelationInput[] {
  if (sort === "title") return [{ title: "asc" }];
  if (sort === "duration") return [{ durationMinutes: "asc" }, { title: "asc" }];
  if (sort === "questions") return [{ questionCount: "desc" }, { title: "asc" }];
  return [{ updatedAt: "desc" }];
}

const examListSelect = {
  id: true,
  title: true,
  status: true,
  category: true,
  accessPolicy: true,
  durationMinutes: true,
  questionCount: true,
  totalMarks: true,
  isPremium: true,
  publishedAt: true,
  startsAt: true,
  endsAt: true,
  createdAt: true,
  updatedAt: true,
  university: { select: { id: true, name: true, shortName: true } },
  department: { select: { id: true, name: true, code: true, college: { select: { id: true, name: true } } } },
  course: { select: { id: true, code: true, title: true } },
  academicYear: { select: { id: true, year: true, label: true } },
  _count: { select: { attempts: true, results: true, questions: true } },
} as const satisfies Prisma.ExamSelect;

export async function listExams(filters: ExamAdminFilters) {
  const where = examAdminWhere(filters);
  const [items, total] = await Promise.all([
    prisma.exam.findMany({
      where,
      select: examListSelect,
      orderBy: examAdminOrderBy(filters.sort),
      skip: (filters.page - 1) * filters.limit,
      take: filters.limit,
    }),
    prisma.exam.count({ where }),
  ]);
  return { items, total };
}

const examDetailInclude = {
  university: { select: { id: true, name: true, shortName: true } },
  department: { select: { id: true, name: true, code: true, college: { select: { id: true, name: true, code: true } } } },
  course: {
    select: {
      id: true,
      code: true,
      title: true,
      departmentId: true,
      universityId: true,
      programCourses: { select: { program: { select: { id: true, name: true, code: true } } } },
    },
  },
  academicYear: { select: { id: true, year: true, label: true } },
  createdBy: { select: { id: true, name: true, email: true } },
  questions: {
    select: {
      id: true,
      questionId: true,
      position: true,
      points: true,
      question: {
        select: {
          id: true,
          text: true,
          type: true,
          difficulty: true,
          status: true,
          points: true,
          deletedAt: true,
          topic: { select: { id: true, name: true } },
          options: { select: { id: true, text: true, position: true, isCorrect: true }, orderBy: { position: "asc" as const } },
        },
      },
    },
    orderBy: { position: "asc" as const },
  },
  _count: { select: { attempts: true, results: true, questions: true } },
} as const satisfies Prisma.ExamInclude;

export type ExamAdminDetail = Prisma.ExamGetPayload<{ include: typeof examDetailInclude }>;

export async function findExamById(id: string): Promise<ExamAdminDetail | null> {
  return prisma.exam.findFirst({ where: { id, deletedAt: null }, include: examDetailInclude });
}

export interface ExamWriteInput {
  universityId?: string;
  departmentId?: string | null;
  courseId?: string;
  academicYearId?: string | null;
  category?: ExamCategoryKey;
  title?: string;
  description?: string | null;
  instructions?: string | null;
  durationMinutes?: number;
  passMarkPercent?: number | null;
  maxAttempts?: number | null;
  retakeCooldownHours?: number | null;
  isPremium?: boolean;
  accessPolicy?: "PUBLIC" | "ENROLLED" | "SUBSCRIPTION" | "INVITE_ONLY";
  startsAt?: Date | null;
  endsAt?: Date | null;
}

export async function createExam(actorId: string, input: ExamWriteInput & { universityId: string; courseId: string; title: string }) {
  try {
    return await prisma.$transaction(async (tx) => {
      const created = await tx.exam.create({
        data: {
          universityId: input.universityId,
          departmentId: input.departmentId ?? null,
          courseId: input.courseId,
          academicYearId: input.academicYearId ?? null,
          category: input.category ?? "EXIT",
          title: input.title,
          description: input.description ?? null,
          instructions: input.instructions ?? null,
          status: "DRAFT",
          accessPolicy: input.accessPolicy ?? "PUBLIC",
          durationMinutes: input.durationMinutes ?? 45,
          passMarkPercent: input.passMarkPercent ?? null,
          maxAttempts: input.maxAttempts ?? null,
          retakeCooldownHours: input.retakeCooldownHours ?? null,
          isPremium: input.isPremium ?? false,
          startsAt: input.startsAt ?? null,
          endsAt: input.endsAt ?? null,
          createdById: actorId,
        },
        include: examDetailInclude,
      });
      await tx.auditLog.create({
        data: {
          actorId,
          action: "CREATE",
          entityType: "Exam",
          entityId: created.id,
          universityId: created.universityId,
          description: `Created examination ${created.title}`,
        },
      });
      return created;
    });
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      throw errors.conflict("An examination with this title already exists in this university");
    }
    throw error;
  }
}

export async function updateExam(actorId: string, existing: ExamAdminDetail, input: ExamWriteInput) {
  try {
    return await prisma.$transaction(async (tx) => {
      const updated = await tx.exam.update({
        where: { id: existing.id },
        data: {
          ...(input.departmentId !== undefined ? { departmentId: input.departmentId } : {}),
          ...(input.courseId !== undefined ? { courseId: input.courseId } : {}),
          ...(input.academicYearId !== undefined ? { academicYearId: input.academicYearId } : {}),
          ...(input.category !== undefined ? { category: input.category } : {}),
          ...(input.title !== undefined ? { title: input.title } : {}),
          ...(input.description !== undefined ? { description: input.description } : {}),
          ...(input.instructions !== undefined ? { instructions: input.instructions } : {}),
          ...(input.durationMinutes !== undefined ? { durationMinutes: input.durationMinutes } : {}),
          ...(input.passMarkPercent !== undefined ? { passMarkPercent: input.passMarkPercent } : {}),
          ...(input.maxAttempts !== undefined ? { maxAttempts: input.maxAttempts } : {}),
          ...(input.retakeCooldownHours !== undefined ? { retakeCooldownHours: input.retakeCooldownHours } : {}),
          ...(input.isPremium !== undefined ? { isPremium: input.isPremium } : {}),
          ...(input.accessPolicy !== undefined ? { accessPolicy: input.accessPolicy } : {}),
          ...(input.startsAt !== undefined ? { startsAt: input.startsAt } : {}),
          ...(input.endsAt !== undefined ? { endsAt: input.endsAt } : {}),
        },
        include: examDetailInclude,
      });
      await tx.auditLog.create({
        data: {
          actorId,
          action: "UPDATE",
          entityType: "Exam",
          entityId: updated.id,
          universityId: updated.universityId,
          description: `Updated examination ${updated.title}`,
        },
      });
      return updated;
    });
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      throw errors.conflict("An examination with this title already exists in this university");
    }
    throw error;
  }
}

async function refreshTotals(tx: Prisma.TransactionClient, examId: string) {
  const aggregate = await tx.examQuestion.aggregate({
    where: { examId },
    _count: { _all: true },
    _sum: { points: true },
  });
  await tx.exam.update({
    where: { id: examId },
    data: { questionCount: aggregate._count._all, totalMarks: aggregate._sum.points ?? 0 },
  });
  return { questionCount: aggregate._count._all, totalMarks: aggregate._sum.points ?? 0 };
}

export async function setExamStatus(actorId: string, examId: string, status: ExamStatus) {
  return prisma.$transaction(async (tx) => {
    const totals = await tx.examQuestion.aggregate({
      where: { examId },
      _count: { _all: true },
      _sum: { points: true },
    });
    const updated = await tx.exam.update({
      where: { id: examId },
      data: {
        status,
        ...(status === "PUBLISHED" ? { publishedAt: new Date() } : {}),
        ...(status === "DRAFT" ? { publishedAt: null } : {}),
        questionCount: totals._count._all,
        totalMarks: totals._sum.points ?? 0,
      },
      select: { id: true, title: true, status: true, universityId: true, questionCount: true, totalMarks: true, publishedAt: true },
    });
    await tx.auditLog.create({
      data: {
        actorId,
        action: status === "PUBLISHED" ? "APPROVE" : "UPDATE",
        entityType: "Exam",
        entityId: examId,
        universityId: updated.universityId,
        description: `Moved examination ${updated.title} to ${status}`,
      },
    });
    return updated;
  });
}

export async function findQuestionForAssociation(questionId: string) {
  return prisma.question.findFirst({
    where: { id: questionId, deletedAt: null },
    select: {
      id: true,
      universityId: true,
      courseId: true,
      status: true,
      deletedAt: true,
      points: true,
      text: true,
      course: { select: { code: true, departmentId: true } },
    },
  });
}

export async function findCourseForExam(courseId: string) {
  return prisma.course.findFirst({
    where: { id: courseId, deletedAt: null },
    select: {
      id: true,
      code: true,
      title: true,
      universityId: true,
      departmentId: true,
      category: true,
      isActive: true,
    },
  });
}

export async function findAcademicYearForUniversity(academicYearId: string, universityId: string) {
  return prisma.academicYear.findFirst({
    where: { id: academicYearId, universityId, isActive: true },
    select: { id: true, year: true, label: true },
  });
}

export async function addExamQuestion(
  actorId: string,
  examId: string,
  input: { questionId: string; points?: number; position?: number },
) {
  return prisma.$transaction(async (tx) => {
    const existing = await tx.examQuestion.findUnique({
      where: { examId_questionId: { examId, questionId: input.questionId } },
      select: { id: true },
    });
    if (existing) throw errors.conflict("This question is already part of the examination");

    const current = await tx.examQuestion.findMany({
      where: { examId },
      select: { id: true, position: true },
      orderBy: { position: "asc" },
    });
    const position = Math.min(Math.max(input.position ?? current.length, 0), current.length);

    await tx.examQuestion.updateMany({
      where: { examId, position: { gte: position } },
      data: { position: { increment: 1 } },
    });

    const created = await tx.examQuestion.create({
      data: {
        examId,
        questionId: input.questionId,
        position,
        points: input.points ?? 1,
      },
      select: { id: true, position: true, points: true, questionId: true },
    });
    const totals = await refreshTotals(tx, examId);
    await tx.auditLog.create({
      data: {
        actorId,
        action: "UPDATE",
        entityType: "ExamQuestion",
        entityId: created.id,
        universityId: (await tx.exam.findUniqueOrThrow({ where: { id: examId }, select: { universityId: true } })).universityId,
        description: `Added question to examination (${totals.questionCount} questions, ${totals.totalMarks} marks)`,
      },
    });
    return created;
  });
}

export async function removeExamQuestion(actorId: string, examId: string, examQuestionId: string) {
  return prisma.$transaction(async (tx) => {
    const exam = await tx.exam.findUniqueOrThrow({ where: { id: examId }, select: { universityId: true, title: true } });
    const existing = await tx.examQuestion.findFirst({ where: { id: examQuestionId, examId }, select: { id: true } });
    if (!existing) throw errors.notFound("Examination question not found");
    await tx.examQuestion.delete({ where: { id: examQuestionId } });
    const remaining = await tx.examQuestion.findMany({ where: { examId }, select: { id: true }, orderBy: { position: "asc" } });
    for (const [index, item] of remaining.entries()) {
      await tx.examQuestion.update({ where: { id: item.id }, data: { position: index } });
    }
    const totals = await refreshTotals(tx, examId);
    await tx.auditLog.create({
      data: {
        actorId,
        action: "UPDATE",
        entityType: "ExamQuestion",
        entityId: examQuestionId,
        universityId: exam.universityId,
        description: `Removed question from ${exam.title} (${totals.questionCount} questions, ${totals.totalMarks} marks)`,
      },
    });
    return { removed: true, ...totals };
  });
}

export async function updateExamQuestion(
  actorId: string,
  examId: string,
  examQuestionId: string,
  input: { points?: number; position?: number },
) {
  return prisma.$transaction(async (tx) => {
    const exam = await tx.exam.findUniqueOrThrow({ where: { id: examId }, select: { universityId: true } });
    const target = await tx.examQuestion.findFirst({ where: { id: examQuestionId, examId }, select: { id: true, position: true } });
    if (!target) throw errors.notFound("Examination question not found");

    if (input.position !== undefined && input.position !== target.position) {
      const all = await tx.examQuestion.findMany({ where: { examId }, select: { id: true }, orderBy: { position: "asc" } });
      const ids = all.map((item) => item.id).filter((id) => id !== examQuestionId);
      const nextIndex = Math.min(Math.max(input.position, 0), ids.length);
      ids.splice(nextIndex, 0, examQuestionId);
      for (const [index, id] of ids.entries()) {
        await tx.examQuestion.update({ where: { id }, data: { position: index } });
      }
    }

    const updated = await tx.examQuestion.update({
      where: { id: examQuestionId },
      data: { ...(input.points !== undefined ? { points: input.points } : {}) },
      select: { id: true, position: true, points: true },
    });
    const totals = await refreshTotals(tx, examId);
    await tx.auditLog.create({
      data: {
        actorId,
        action: "UPDATE",
        entityType: "ExamQuestion",
        entityId: examQuestionId,
        universityId: exam.universityId,
        description: `Updated examination question (${totals.questionCount} questions, ${totals.totalMarks} marks)`,
      },
    });
    return updated;
  });
}

export async function reorderExamQuestions(
  actorId: string,
  examId: string,
  items: readonly { examQuestionId: string; position: number }[],
) {
  return prisma.$transaction(async (tx) => {
    const exam = await tx.exam.findUniqueOrThrow({ where: { id: examId }, select: { universityId: true } });
    const existing = await tx.examQuestion.findMany({ where: { examId }, select: { id: true } });
    const ordered = normalizeQuestionOrder(
      existing.map((item) => item.id),
      items,
    );
    for (const [index, item] of ordered.entries()) {
      await tx.examQuestion.update({ where: { id: item.examQuestionId }, data: { position: index } });
    }
    await tx.auditLog.create({
      data: {
        actorId,
        action: "UPDATE",
        entityType: "ExamQuestion",
        entityId: examId,
        universityId: exam.universityId,
        description: "Reordered examination questions",
      },
    });
    return { reordered: ordered.length };
  });
}

export async function listAcademicYears(universityScope: string[] | null) {
  return prisma.academicYear.findMany({
    where: {
      isActive: true,
      ...(universityScope ? { universityId: { in: universityScope } } : {}),
    },
    select: { id: true, year: true, label: true, universityId: true },
    orderBy: { year: "desc" },
    take: 50,
  });
}

export async function listPublishedQuestionsForSelection(filters: {
  universityScope: string[] | null;
  departmentScope: string[] | null;
  universityId?: string;
  courseId?: string;
  search?: string;
  limit?: number;
}) {
  const courseFilter: Prisma.CourseWhereInput = {};
  if (filters.departmentScope) courseFilter.departmentId = { in: filters.departmentScope };
  return prisma.question.findMany({
    where: {
      status: "PUBLISHED",
      deletedAt: null,
      ...(filters.universityScope ? { universityId: { in: filters.universityScope } } : {}),
      ...(filters.universityId ? { universityId: filters.universityId } : {}),
      ...(filters.courseId ? { courseId: filters.courseId } : {}),
      ...(Object.keys(courseFilter).length > 0 ? { course: courseFilter } : {}),
      ...(filters.search
        ? {
            OR: [
              { text: { contains: filters.search, mode: "insensitive" as const } },
              { course: { code: { contains: filters.search, mode: "insensitive" as const } } },
            ],
          }
        : {}),
    },
    select: {
      id: true,
      text: true,
      type: true,
      difficulty: true,
      points: true,
      course: { select: { id: true, code: true, title: true } },
      topic: { select: { id: true, name: true } },
    },
    orderBy: { updatedAt: "desc" },
    take: filters.limit ?? 50,
  });
}
