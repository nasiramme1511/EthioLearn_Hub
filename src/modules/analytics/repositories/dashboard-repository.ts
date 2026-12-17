import type { ExamMode } from "@/generated/prisma/client";
import { prisma } from "@/lib/db/prisma";
import type {
  ActiveAttemptSummary,
  BookmarkSummary,
  LearningProgressItem,
  RecentActivityItem,
  ScorePoint,
} from "../domain/dashboard";

export async function getActiveAttempts(userId: string): Promise<ActiveAttemptSummary[]> {
  const attempts = await prisma.examAttempt.findMany({
    where: { userId, status: "IN_PROGRESS" },
    select: {
      id: true,
      examId: true,
      mode: true,
      startedAt: true,
      deadlineAt: true,
      exam: { select: { title: true, questionCount: true, course: { select: { code: true } } } },
      answers: { select: { selectedOptionIds: true, textAnswer: true, booleanAnswer: true, visited: true } },
    },
    orderBy: { startedAt: "desc" },
    take: 5,
  });

  return attempts.map((attempt): ActiveAttemptSummary => {
    const answeredCount = attempt.answers.filter((answer) =>
      answer.selectedOptionIds.length > 0 || Boolean(answer.textAnswer) || answer.booleanAnswer !== null,
    ).length;
    const mode: ExamMode = attempt.mode;
    return {
      id: attempt.id,
      examId: attempt.examId,
      examTitle: attempt.exam.title,
      courseCode: attempt.exam.course.code,
      mode,
      deadlineAt: attempt.deadlineAt?.toISOString() ?? null,
      startedAt: attempt.startedAt.toISOString(),
      answeredCount,
      questionCount: attempt.exam.questionCount,
      href: mode === "PRACTICE" ? `/practice/${attempt.examId}` : `/exam-take/${attempt.examId}`,
    };
  });
}

export async function getDashboardStats(userId: string) {
  const [attempts, results, progress] = await Promise.all([
    prisma.examAttempt.count({ where: { userId } }),
    prisma.examResult.aggregate({
      where: { userId },
      _avg: { percentage: true },
      _sum: { timeSpentSeconds: true },
      _count: true,
    }),
    prisma.dailyProgress.findMany({ where: { userId }, select: { questionsAnswered: true } }),
  ]);
  return {
    attempts,
    completed: results._count,
    averageScore: results._avg.percentage,
    questionsAnswered: progress.reduce((sum, item) => sum + item.questionsAnswered, 0),
    totalTimeSpentSeconds: results._sum.timeSpentSeconds ?? 0,
  };
}

export async function getScoreTrend(userId: string, days = 14): Promise<ScorePoint[]> {
  const from = new Date(Date.now() - (days - 1) * 86_400_000);
  const rows = await prisma.dailyProgress.findMany({
    where: { userId, date: { gte: from } },
    select: { date: true, averageScore: true, examsCompleted: true, questionsAnswered: true },
    orderBy: { date: "asc" },
  });
  return rows.map((row) => ({
    date: row.date.toISOString().slice(0, 10),
    percentage: Math.round((row.averageScore ?? 0) * 100) / 100,
    examsCompleted: row.examsCompleted,
    questionsAnswered: row.questionsAnswered,
  }));
}

export async function getRecentResults(userId: string, limit = 5) {
  const rows = await prisma.examResult.findMany({
    where: { userId },
    select: {
      id: true,
      percentage: true,
      obtainedMarks: true,
      totalMarks: true,
      passed: true,
      timeSpentSeconds: true,
      createdAt: true,
      attempt: { select: { mode: true } },
      exam: { select: { title: true, course: { select: { code: true } } } },
    },
    orderBy: { createdAt: "desc" },
    take: limit,
  });
  return rows.map((row) => ({
    id: row.id,
    examTitle: row.exam.title,
    courseCode: row.exam.course.code,
    mode: row.attempt.mode,
    percentage: row.percentage,
    obtainedMarks: row.obtainedMarks,
    totalMarks: row.totalMarks,
    passed: row.passed,
    timeSpentSeconds: row.timeSpentSeconds,
    createdAt: row.createdAt.toISOString(),
  }));
}

export async function getBreakdownResults(userId: string, limit = 10) {
  return prisma.examResult.findMany({
    where: { userId },
    select: { breakdown: true },
    orderBy: { createdAt: "desc" },
    take: limit,
  });
}

export async function getRecentActivities(userId: string, limit = 6): Promise<RecentActivityItem[]> {
  const rows = await prisma.learningActivity.findMany({
    where: { userId },
    select: { id: true, type: true, entityType: true, entityId: true, occurredAt: true },
    orderBy: { occurredAt: "desc" },
    take: limit,
  });
  return rows.map((row) => ({
    id: row.id,
    type: row.type,
    entityType: row.entityType,
    entityId: row.entityId,
    occurredAt: row.occurredAt.toISOString(),
  }));
}

export async function getBookmarks(userId: string, limit = 6): Promise<BookmarkSummary[]> {
  const rows = await prisma.bookmark.findMany({
    where: { userId },
    select: {
      id: true,
      targetType: true,
      createdAt: true,
      exam: { select: { id: true, title: true, course: { select: { code: true } } } },
      question: { select: { id: true, text: true, course: { select: { code: true } } } },
      material: { select: { id: true, title: true, type: true } },
    },
    orderBy: { createdAt: "desc" },
    take: limit,
  });

  return rows.flatMap((row): BookmarkSummary[] => {
    if (row.targetType === "EXAM" && row.exam) {
      return [{
        id: row.id,
        targetType: "EXAM",
        title: row.exam.title,
        subtitle: row.exam.course.code,
        href: `/exams/${row.exam.id}`,
        createdAt: row.createdAt.toISOString(),
      }];
    }
    if (row.targetType === "QUESTION" && row.question) {
      return [{
        id: row.id,
        targetType: "QUESTION",
        title: row.question.text.slice(0, 90),
        subtitle: row.question.course.code,
        href: `/question-bank/${row.question.id}`,
        createdAt: row.createdAt.toISOString(),
      }];
    }
    if (row.targetType === "MATERIAL" && row.material) {
      return [{
        id: row.id,
        targetType: "MATERIAL",
        title: row.material.title,
        subtitle: row.material.type,
        href: `/materials/${row.material.id}`,
        createdAt: row.createdAt.toISOString(),
      }];
    }
    return [];
  });
}

export async function getLearningProgress(userId: string, limit = 6): Promise<LearningProgressItem[]> {
  const rows = await prisma.studyProgress.findMany({
    where: { userId },
    select: {
      id: true,
      progressPercent: true,
      completed: true,
      updatedAt: true,
      course: { select: { code: true, title: true } },
      topic: { select: { name: true } },
      material: { select: { title: true } },
    },
    orderBy: { updatedAt: "desc" },
    take: limit,
  });

  return rows.map((row) => ({
    id: row.id,
    title: row.topic?.name ?? row.material?.title ?? row.course?.title ?? "Study item",
    subtitle: row.course ? `${row.course.code} — ${row.course.title}` : null,
    progressPercent: row.progressPercent,
    completed: row.completed,
    updatedAt: row.updatedAt.toISOString(),
  }));
}

export async function getStudentIdentity(userId: string) {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: {
      name: true,
      email: true,
      image: true,
      profile: { select: { firstName: true, lastName: true, avatarUrl: true } },
    },
  });
  if (!user) return null;
  return {
    name: user.name,
    email: user.email,
    avatarUrl: user.profile?.avatarUrl ?? user.image ?? null,
    firstName: user.profile?.firstName ?? null,
    lastName: user.profile?.lastName ?? null,
  };
}

export async function getStudentProfileOverview(userId: string) {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: {
      name: true,
      email: true,
      image: true,
      createdAt: true,
      university: { select: { name: true, shortName: true } },
      profile: {
        select: {
          firstName: true,
          lastName: true,
          avatarUrl: true,
          phone: true,
          studentId: true,
          graduationYear: true,
          city: true,
          region: true,
          country: true,
          bio: true,
        },
      },
      enrollments: {
        where: { status: "ACTIVE" },
        select: { studentId: true, department: { select: { name: true, code: true } } },
        take: 1,
      },
    },
  });
  if (!user) return null;
  const activeEnrollment = user.enrollments[0] ?? null;
  return {
    name: user.name,
    email: user.email,
    avatarUrl: user.profile?.avatarUrl ?? user.image ?? null,
    createdAt: user.createdAt.toISOString(),
    university: user.university,
    profile: user.profile,
    enrollment: activeEnrollment
      ? {
          studentId: activeEnrollment.studentId,
          departmentName: activeEnrollment.department?.name ?? null,
          departmentCode: activeEnrollment.department?.code ?? null,
        }
      : null,
  };
}

export async function getOverallLearningProgress(userId: string) {
  const aggregate = await prisma.studyProgress.aggregate({
    where: { userId },
    _avg: { progressPercent: true },
    _count: { _all: true },
  });
  return {
    averagePercent: Math.round(aggregate._avg.progressPercent ?? 0),
    trackedItems: aggregate._count._all,
  };
}
