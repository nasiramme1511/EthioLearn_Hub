import { createHash } from "node:crypto";
import { Prisma, type Difficulty, type QuestionStatus, type QuestionType } from "@/generated/prisma/client";
import { prisma } from "@/lib/db/prisma";
import { errors } from "@/lib/validation/errors";

export interface AdminQuestionFilters {
  universityScope: string[] | null;
  departmentScope: string[] | null;
  universityId?: string;
  departmentId?: string;
  programId?: string;
  courseId?: string;
  topicId?: string;
  sourceId?: string;
  tag?: string;
  status: "all" | "draft" | "pending" | "approved" | "published" | "rejected" | "archived";
  type?: QuestionType;
  difficulty?: Difficulty;
  search?: string;
  sort: "newest" | "oldest" | "text" | "difficulty";
  page: number;
  limit: number;
}

const statusMap: Record<Exclude<AdminQuestionFilters["status"], "all">, QuestionStatus> = {
  draft: "DRAFT",
  pending: "PENDING_REVIEW",
  approved: "APPROVED",
  published: "PUBLISHED",
  rejected: "REJECTED",
  archived: "ARCHIVED",
};

function adminWhere(filters: AdminQuestionFilters): Prisma.QuestionWhereInput {
  const contains = filters.search
    ? {
        OR: [
          { text: { contains: filters.search, mode: "insensitive" as const } },
          { course: { title: { contains: filters.search, mode: "insensitive" as const } } },
          { course: { code: { contains: filters.search, mode: "insensitive" as const } } },
          { topic: { name: { contains: filters.search, mode: "insensitive" as const } } },
        ],
      }
    : {};
  const courseFilter: Prisma.CourseWhereInput = {};
  if (filters.departmentScope) courseFilter.departmentId = { in: filters.departmentScope };
  if (filters.departmentId) courseFilter.departmentId = filters.departmentId;
  if (filters.programId) courseFilter.programCourses = { some: { programId: filters.programId } };

  return {
    deletedAt: null,
    ...(filters.universityScope ? { universityId: { in: filters.universityScope } } : {}),
    ...(filters.universityId ? { universityId: filters.universityId } : {}),
    ...(Object.keys(courseFilter).length > 0 ? { course: courseFilter } : {}),
    ...(filters.courseId ? { courseId: filters.courseId } : {}),
    ...(filters.topicId ? { topicId: filters.topicId } : {}),
    ...(filters.sourceId ? { sourceId: filters.sourceId } : {}),
    ...(filters.tag ? { tags: { some: { tag: { name: { equals: filters.tag, mode: "insensitive" } } } } } : {}),
    ...(filters.status !== "all" ? { status: statusMap[filters.status] } : {}),
    ...(filters.type ? { type: filters.type } : {}),
    ...(filters.difficulty ? { difficulty: filters.difficulty } : {}),
    ...contains,
  };
}

function adminOrderBy(sort: AdminQuestionFilters["sort"]): Prisma.QuestionOrderByWithRelationInput[] {
  if (sort === "oldest") return [{ createdAt: "asc" }];
  if (sort === "text") return [{ text: "asc" }];
  if (sort === "difficulty") return [{ difficulty: "asc" }, { updatedAt: "desc" }];
  return [{ updatedAt: "desc" }];
}

const adminListSelect = {
  id: true,
  text: true,
  type: true,
  difficulty: true,
  status: true,
  points: true,
  version: true,
  academicYear: true,
  createdAt: true,
  updatedAt: true,
  publishedAt: true,
  course: { select: { id: true, code: true, title: true, departmentId: true, universityId: true } },
  topic: { select: { id: true, name: true } },
  university: { select: { id: true, name: true, shortName: true } },
  source: { select: { id: true, name: true, kind: true, isVerified: true } },
  _count: { select: { options: true, examQuestions: true, answers: true } },
} as const satisfies Prisma.QuestionSelect;

export async function listQuestions(filters: AdminQuestionFilters) {
  const where = adminWhere(filters);
  const [items, total] = await Promise.all([
    prisma.question.findMany({
      where,
      select: adminListSelect,
      orderBy: adminOrderBy(filters.sort),
      skip: (filters.page - 1) * filters.limit,
      take: filters.limit,
    }),
    prisma.question.count({ where }),
  ]);
  return { items, total };
}

const adminDetailInclude = {
  course: {
    select: {
      id: true,
      code: true,
      title: true,
      departmentId: true,
      universityId: true,
      category: true,
      isActive: true,
      deletedAt: true,
    },
  },
  topic: { select: { id: true, name: true, courseId: true } },
  university: { select: { id: true, name: true, shortName: true } },
  source: { select: { id: true, name: true, kind: true, isVerified: true, year: true } },
  options: { select: { id: true, text: true, position: true, isCorrect: true, explanation: true }, orderBy: { position: "asc" as const } },
  explanations: {
    select: { id: true, body: true, isApproved: true, createdAt: true, createdBy: { select: { id: true, name: true } } },
    orderBy: { createdAt: "desc" as const },
  },
  tags: { select: { tag: { select: { id: true, name: true, slug: true } } } },
  reviews: {
    select: {
      id: true,
      decision: true,
      comment: true,
      reviewedAt: true,
      reviewer: { select: { id: true, name: true, email: true } },
    },
    orderBy: { reviewedAt: "desc" as const },
    take: 10,
  },
  examQuestions: {
    select: {
      id: true,
      position: true,
      points: true,
      exam: { select: { id: true, title: true, status: true, deletedAt: true, publishedAt: true } },
    },
    orderBy: { exam: { title: "asc" as const } },
  },
  _count: { select: { examQuestions: true, answers: true } },
} as const satisfies Prisma.QuestionInclude;

export type AdminQuestionDetail = Prisma.QuestionGetPayload<{ include: typeof adminDetailInclude }>;

export async function findQuestionById(id: string): Promise<AdminQuestionDetail | null> {
  return prisma.question.findFirst({ where: { id, deletedAt: null }, include: adminDetailInclude });
}

export async function countPublishedExamUsage(questionId: string) {
  return prisma.examQuestion.count({
    where: { questionId, exam: { status: "PUBLISHED", deletedAt: null } },
  });
}

export interface QuestionWriteInput {
  courseId: string;
  topicId: string | null;
  type: QuestionType;
  difficulty: Difficulty;
  text: string;
  fingerprint: string;
  correctText: string | null;
  correctBoolean: boolean | null;
  points: number;
  timeEstimateSeconds: number | null;
  academicYear: number | null;
  sourceId: string | null;
  options: Array<{ text: string; isCorrect: boolean; explanation: string | null; position: number }>;
  tags: string[];
  explanation: string | null;
}

function tagConnections(tags: string[]) {
  return tags.map((name) => {
    const trimmed = name.trim();
    const base = trimmed.toLocaleLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "tag";
    const suffix = createHash("sha1").update(trimmed.toLocaleLowerCase()).digest("hex").slice(0, 8);
    return {
      tag: {
        connectOrCreate: {
          where: { name: trimmed },
          create: { name: trimmed, slug: `${base}-${suffix}` },
        },
      },
    };
  });
}

function snapshot(question: AdminQuestionDetail) {
  return {
    id: question.id,
    text: question.text,
    type: question.type,
    difficulty: question.difficulty,
    status: question.status,
    points: question.points,
    version: question.version,
    correctText: question.correctText,
    correctBoolean: question.correctBoolean,
    options: question.options.map((option) => ({
      id: option.id,
      text: option.text,
      position: option.position,
      isCorrect: option.isCorrect,
      explanation: option.explanation,
    })),
    tags: question.tags.map((tag) => tag.tag.name),
  } satisfies Prisma.InputJsonValue;
}

export async function createQuestion(actorId: string, universityId: string, input: QuestionWriteInput) {
  try {
    return await prisma.$transaction(async (tx) => {
      const created = await tx.question.create({
        data: {
          universityId,
          courseId: input.courseId,
          topicId: input.topicId,
          type: input.type,
          difficulty: input.difficulty,
          status: "DRAFT",
          text: input.text,
          fingerprint: input.fingerprint,
          correctText: input.correctText,
          correctBoolean: input.correctBoolean,
          points: input.points,
          timeEstimateSeconds: input.timeEstimateSeconds,
          academicYear: input.academicYear,
          sourceId: input.sourceId,
          createdById: actorId,
          options: { create: input.options },
          tags: input.tags.length > 0 ? { create: tagConnections(input.tags) } : undefined,
          explanations:
            input.explanation && input.explanation.length > 0
              ? { create: [{ body: input.explanation, createdById: actorId }] }
              : undefined,
        },
        include: adminDetailInclude,
      });
      await tx.questionVersion.create({
        data: {
          questionId: created.id,
          version: created.version,
          snapshot: snapshot(created),
          changedById: actorId,
          changeNote: "Initial version",
        },
      });
      await tx.auditLog.create({
        data: {
          actorId,
          action: "CREATE",
          entityType: "Question",
          entityId: created.id,
          universityId,
          description: `Created question in ${created.course.code}`,
        },
      });
      return created;
    });
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      throw errors.conflict("A question with this text already exists in this course");
    }
    throw error;
  }
}

export interface QuestionUpdateInput extends Partial<Omit<QuestionWriteInput, "courseId">> {
  status?: QuestionStatus;
  updatedById: string;
}

export async function updateQuestion(actorId: string, existing: AdminQuestionDetail, input: QuestionUpdateInput) {
  try {
    return await prisma.$transaction(async (tx) => {
      await tx.questionVersion.create({
        data: {
          questionId: existing.id,
          version: existing.version,
          snapshot: snapshot(existing),
          changedById: actorId,
          changeNote: "Version captured before edit",
        },
      });

      if (input.options) {
        await tx.questionOption.deleteMany({ where: { questionId: existing.id } });
        await tx.questionOption.createMany({
          data: input.options.map((option) => ({
            questionId: existing.id,
            text: option.text,
            isCorrect: option.isCorrect,
            explanation: option.explanation,
            position: option.position,
          })),
        });
      }

      if (input.tags) {
        await tx.questionTag.deleteMany({ where: { questionId: existing.id } });
        if (input.tags.length > 0) {
          await tx.questionTag.createMany({
            data: await Promise.all(
              input.tags.map(async (name) => {
                const trimmed = name.trim();
                const base = trimmed.toLocaleLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "tag";
                const suffix = createHash("sha1").update(trimmed.toLocaleLowerCase()).digest("hex").slice(0, 8);
                const tag = await tx.tag.upsert({
                  where: { name: trimmed },
                  update: {},
                  create: { name: trimmed, slug: `${base}-${suffix}` },
                  select: { id: true },
                });
                return { questionId: existing.id, tagId: tag.id };
              }),
            ),
          });
        }
      }

      if (input.explanation !== undefined && input.explanation && input.explanation.length > 0) {
        await tx.questionExplanation.create({
          data: { questionId: existing.id, body: input.explanation, createdById: actorId },
        });
      }

      const updated = await tx.question.update({
        where: { id: existing.id },
        data: {
          ...(input.topicId !== undefined ? { topicId: input.topicId } : {}),
          ...(input.type !== undefined ? { type: input.type } : {}),
          ...(input.difficulty !== undefined ? { difficulty: input.difficulty } : {}),
          ...(input.text !== undefined ? { text: input.text } : {}),
          ...(input.fingerprint !== undefined ? { fingerprint: input.fingerprint } : {}),
          ...(input.correctText !== undefined ? { correctText: input.correctText } : {}),
          ...(input.correctBoolean !== undefined ? { correctBoolean: input.correctBoolean } : {}),
          ...(input.points !== undefined ? { points: input.points } : {}),
          ...(input.timeEstimateSeconds !== undefined ? { timeEstimateSeconds: input.timeEstimateSeconds } : {}),
          ...(input.academicYear !== undefined ? { academicYear: input.academicYear } : {}),
          ...(input.sourceId !== undefined ? { sourceId: input.sourceId } : {}),
          ...(input.status !== undefined ? { status: input.status } : {}),
          updatedById: actorId,
          version: { increment: 1 },
        },
        include: adminDetailInclude,
      });
      await tx.auditLog.create({
        data: {
          actorId,
          action: "UPDATE",
          entityType: "Question",
          entityId: updated.id,
          universityId: updated.universityId,
          description: `Updated question in ${updated.course.code}`,
        },
      });
      return updated;
    });
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      throw errors.conflict("A question with this text already exists in this course");
    }
    throw error;
  }
}

export async function setQuestionStatus(actorId: string, id: string, status: QuestionStatus) {
  return prisma.$transaction(async (tx) => {
    const updated = await tx.question.update({
      where: { id },
      data: {
        status,
        ...(status === "PUBLISHED" ? { publishedAt: new Date() } : {}),
      },
      select: { id: true, status: true, universityId: true, publishedAt: true, course: { select: { code: true } } },
    });
    await tx.auditLog.create({
      data: {
        actorId,
        action: status === "PUBLISHED" ? "APPROVE" : "UPDATE",
        entityType: "Question",
        entityId: id,
        universityId: updated.universityId,
        description: `Moved question in ${updated.course.code} to ${status}`,
      },
    });
    return updated;
  });
}

export async function createQuestionReview(
  actorId: string,
  id: string,
  decision: "APPROVE" | "REJECT" | "REQUEST_CHANGES",
  comment: string | null,
  nextStatus: QuestionStatus,
) {
  return prisma.$transaction(async (tx) => {
    const review = await tx.questionReview.create({
      data: { questionId: id, reviewerId: actorId, decision, comment },
      select: { id: true, decision: true, comment: true, reviewedAt: true },
    });
    const updated = await tx.question.update({
      where: { id },
      data: { status: nextStatus },
      select: { id: true, status: true, universityId: true, course: { select: { code: true } } },
    });
    await tx.auditLog.create({
      data: {
        actorId,
        action: decision === "REJECT" ? "REJECT" : "APPROVE",
        entityType: "Question",
        entityId: id,
        universityId: updated.universityId,
        description: `Reviewed question in ${updated.course.code}: ${decision}`,
      },
    });
    return { review, status: updated.status };
  });
}

// --- Student-facing queries ---

export interface StudentQuestionFilters {
  universityId?: string;
  departmentId?: string;
  programId?: string;
  courseId?: string;
  topicId?: string;
  difficulty?: Difficulty;
  type?: QuestionType;
  search?: string;
  sort: "newest" | "text" | "difficulty";
  page: number;
  limit: number;
}

const studentSelect = {
  id: true,
  text: true,
  type: true,
  difficulty: true,
  points: true,
  publishedAt: true,
  course: { select: { id: true, code: true, title: true, isActive: true } },
  topic: { select: { id: true, name: true } },
  university: { select: { id: true, name: true, shortName: true } },
  options: { select: { id: true, text: true, position: true }, orderBy: { position: "asc" as const } },
  examQuestions: {
    where: { exam: { status: "PUBLISHED", deletedAt: null } },
    select: { exam: { select: { id: true, title: true } } },
    orderBy: { exam: { publishedAt: "desc" as const } },
    take: 3,
  },
} as const satisfies Prisma.QuestionSelect;

function studentWhere(filters: StudentQuestionFilters): Prisma.QuestionWhereInput {
  const courseFilter: Prisma.CourseWhereInput = {
    isActive: true,
    deletedAt: null,
    university: { isActive: true, deletedAt: null },
  };
  if (filters.departmentId) courseFilter.departmentId = filters.departmentId;
  if (filters.programId) courseFilter.programCourses = { some: { programId: filters.programId } };

  return {
    status: "PUBLISHED",
    deletedAt: null,
    course: courseFilter,
    ...(filters.universityId ? { universityId: filters.universityId } : {}),
    ...(filters.courseId ? { courseId: filters.courseId } : {}),
    ...(filters.topicId ? { topicId: filters.topicId } : {}),
    ...(filters.difficulty ? { difficulty: filters.difficulty } : {}),
    ...(filters.type ? { type: filters.type } : {}),
    ...(filters.search
      ? {
          OR: [
            { text: { contains: filters.search, mode: "insensitive" as const } },
            { course: { title: { contains: filters.search, mode: "insensitive" as const } } },
            { course: { code: { contains: filters.search, mode: "insensitive" as const } } },
            { topic: { name: { contains: filters.search, mode: "insensitive" as const } } },
          ],
        }
      : {}),
  };
}

function studentOrderBy(sort: StudentQuestionFilters["sort"]): Prisma.QuestionOrderByWithRelationInput[] {
  if (sort === "text") return [{ text: "asc" }];
  if (sort === "difficulty") return [{ difficulty: "asc" }, { publishedAt: "desc" }];
  return [{ publishedAt: "desc" }, { createdAt: "desc" }];
}

export async function listStudentQuestions(filters: StudentQuestionFilters) {
  const where = studentWhere(filters);
  const [items, total] = await Promise.all([
    prisma.question.findMany({
      where,
      select: studentSelect,
      orderBy: studentOrderBy(filters.sort),
      skip: (filters.page - 1) * filters.limit,
      take: filters.limit,
    }),
    prisma.question.count({ where }),
  ]);
  return { items, total };
}

export async function findStudentQuestion(id: string) {
  return prisma.question.findFirst({
    where: {
      id,
      status: "PUBLISHED",
      deletedAt: null,
      course: { isActive: true, deletedAt: null, university: { isActive: true, deletedAt: null } },
    },
    select: studentSelect,
  });
}

export async function listStudentCourses(filters: { universityId?: string; departmentId?: string; programId?: string; search?: string }) {
  return prisma.course.findMany({
    where: {
      isActive: true,
      deletedAt: null,
      university: { isActive: true, deletedAt: null },
      questions: { some: { status: "PUBLISHED", deletedAt: null } },
      ...(filters.universityId ? { universityId: filters.universityId } : {}),
      ...(filters.departmentId ? { departmentId: filters.departmentId } : {}),
      ...(filters.programId ? { programCourses: { some: { programId: filters.programId } } } : {}),
      ...(filters.search
        ? {
            OR: [
              { title: { contains: filters.search, mode: "insensitive" as const } },
              { code: { contains: filters.search, mode: "insensitive" as const } },
            ],
          }
        : {}),
    },
    select: {
      id: true,
      code: true,
      title: true,
      departmentId: true,
      university: { select: { id: true, name: true, shortName: true } },
      department: { select: { id: true, name: true, code: true } },
      _count: { select: { questions: { where: { status: "PUBLISHED", deletedAt: null } } } },
    },
    orderBy: [{ code: "asc" }],
    take: 200,
  });
}

export async function listStudentTopics(filters: { courseId?: string; universityId?: string; departmentId?: string; search?: string }) {
  return prisma.topic.findMany({
    where: {
      isActive: true,
      deletedAt: null,
      course: {
        isActive: true,
        deletedAt: null,
        university: { isActive: true, deletedAt: null },
        ...(filters.departmentId ? { departmentId: filters.departmentId } : {}),
      },
      questions: { some: { status: "PUBLISHED", deletedAt: null } },
      ...(filters.courseId ? { courseId: filters.courseId } : {}),
      ...(filters.universityId ? { universityId: filters.universityId } : {}),
      ...(filters.search
        ? {
            OR: [
              { name: { contains: filters.search, mode: "insensitive" as const } },
              { course: { code: { contains: filters.search, mode: "insensitive" as const } } },
            ],
          }
        : {}),
    },
    select: {
      id: true,
      name: true,
      courseId: true,
      course: { select: { id: true, code: true, title: true } },
      _count: { select: { questions: { where: { status: "PUBLISHED", deletedAt: null } } } },
    },
    orderBy: [{ course: { code: "asc" } }, { position: "asc" }, { name: "asc" }],
    take: 300,
  });
}

export async function listStudentUniversities() {
  return prisma.university.findMany({
    where: {
      isActive: true,
      deletedAt: null,
      courses: { some: { questions: { some: { status: "PUBLISHED", deletedAt: null } }, deletedAt: null, isActive: true } },
    },
    select: { id: true, name: true, shortName: true },
    orderBy: { name: "asc" },
    take: 100,
  });
}

export async function listStudentDepartments(universityId?: string) {
  return prisma.department.findMany({
    where: {
      isActive: true,
      deletedAt: null,
      ...(universityId ? { universityId } : {}),
      courses: { some: { questions: { some: { status: "PUBLISHED", deletedAt: null } }, deletedAt: null, isActive: true } },
    },
    select: { id: true, name: true, code: true, universityId: true },
    orderBy: { name: "asc" },
    take: 200,
  });
}

export async function listStudentPrograms(universityId?: string, departmentId?: string) {
  return prisma.program.findMany({
    where: {
      isActive: true,
      deletedAt: null,
      ...(universityId ? { universityId } : {}),
      ...(departmentId ? { departmentId } : {}),
      programCourses: {
        some: { course: { questions: { some: { status: "PUBLISHED", deletedAt: null } }, deletedAt: null, isActive: true } },
      },
    },
    select: { id: true, name: true, code: true, departmentId: true, universityId: true },
    orderBy: { name: "asc" },
    take: 200,
  });
}

export async function findCourseForQuestion(courseId: string) {
  return prisma.course.findFirst({
    where: { id: courseId, deletedAt: null },
    select: {
      id: true,
      code: true,
      title: true,
      universityId: true,
      departmentId: true,
      isActive: true,
      category: true,
      university: { select: { id: true, name: true } },
      department: { select: { id: true, name: true, code: true } },
    },
  });
}

export async function findTopicForCourse(topicId: string) {
  return prisma.topic.findFirst({
    where: { id: topicId, deletedAt: null },
    select: { id: true, name: true, courseId: true, universityId: true, isActive: true, deletedAt: true },
  });
}

export async function findSource(sourceId: string) {
  return prisma.questionSource.findUnique({
    where: { id: sourceId },
    select: { id: true, universityId: true, name: true },
  });
}

export async function listAdminCourses(filters: {
  universityScope: string[] | null;
  departmentScope: string[] | null;
  universityId?: string;
  departmentId?: string;
  search?: string;
  limit?: number;
}) {
  const courseFilter: Prisma.CourseWhereInput = { deletedAt: null, isActive: true };
  if (filters.departmentScope) courseFilter.departmentId = { in: filters.departmentScope };
  if (filters.departmentId) courseFilter.departmentId = filters.departmentId;
  return prisma.course.findMany({
    where: {
      ...courseFilter,
      ...(filters.universityScope ? { universityId: { in: filters.universityScope } } : {}),
      ...(filters.universityId ? { universityId: filters.universityId } : {}),
      ...(filters.search
        ? {
            OR: [
              { title: { contains: filters.search, mode: "insensitive" as const } },
              { code: { contains: filters.search, mode: "insensitive" as const } },
            ],
          }
        : {}),
    },
    select: {
      id: true,
      code: true,
      title: true,
      departmentId: true,
      universityId: true,
      category: true,
      department: { select: { id: true, name: true, code: true } },
      university: { select: { id: true, name: true, shortName: true } },
    },
    orderBy: { code: "asc" },
    take: filters.limit ?? 300,
  });
}

export async function listAdminTopics(filters: {
  universityScope: string[] | null;
  departmentScope: string[] | null;
  courseId?: string;
  search?: string;
  limit?: number;
}) {
  const courseFilter: Prisma.CourseWhereInput = { deletedAt: null };
  if (filters.departmentScope) courseFilter.departmentId = { in: filters.departmentScope };
  return prisma.topic.findMany({
    where: {
      deletedAt: null,
      isActive: true,
      ...(filters.universityScope ? { universityId: { in: filters.universityScope } } : {}),
      ...(filters.courseId ? { courseId: filters.courseId } : {}),
      ...(Object.keys(courseFilter).length > 0 ? { course: courseFilter } : {}),
      ...(filters.search ? { name: { contains: filters.search, mode: "insensitive" as const } } : {}),
    },
    select: {
      id: true,
      name: true,
      courseId: true,
      course: { select: { id: true, code: true, title: true } },
    },
    orderBy: [{ course: { code: "asc" } }, { position: "asc" }, { name: "asc" }],
    take: filters.limit ?? 500,
  });
}

export async function listQuestionSources(universityScope: string[] | null) {
  return prisma.questionSource.findMany({
    where: {
      ...(universityScope ? { OR: [{ universityId: null }, { universityId: { in: universityScope } }] } : {}),
    },
    select: { id: true, name: true, kind: true, isVerified: true, universityId: true },
    orderBy: { name: "asc" },
    take: 100,
  });
}
