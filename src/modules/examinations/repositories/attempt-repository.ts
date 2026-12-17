import { Prisma, type AttemptEventType, type ExamMode, type QuestionType, type SourceKind } from "@/generated/prisma/client";
import { prisma } from "@/lib/db/prisma";
import { errors } from "@/lib/validation/errors";
import { isExpired, type AttemptPresentation } from "../domain/attempt-rules";

const attemptInclude = {
  exam: {
    select: {
      id: true,
      title: true,
      category: true,
      isPremium: true,
      accessPolicy: true,
      durationMinutes: true,
      passMarkPercent: true,
      universityId: true,
      departmentId: true,
      courseId: true,
      course: { select: { id: true, code: true, title: true } },
      university: { select: { id: true, name: true, shortName: true } },
    },
  },
  answers: true,
  result: { select: { id: true, createdAt: true } },
} as const satisfies Prisma.ExamAttemptInclude;

export type AttemptRecord = Prisma.ExamAttemptGetPayload<{ include: typeof attemptInclude }>;

export type PresentationPayload = AttemptPresentation & { examId: string };

export interface SnapshotOption {
  id: string;
  text: string;
  position: number;
  isCorrect: boolean;
}

export interface SnapshotQuestion {
  id: string;
  text: string;
  type: QuestionType;
  points: number;
  topicId: string | null;
  topicName: string;
  sourceKind: SourceKind | null;
  sourceVerified: boolean | null;
  options: SnapshotOption[];
  correctText: string | null;
  correctBoolean: boolean | null;
}

export interface QuestionSnapshotPayload {
  version: 1;
  examId: string;
  questions: SnapshotQuestion[];
}

export interface CreateAttemptInput {
  examId: string;
  userId: string;
  universityId: string;
  mode: ExamMode;
  seed: number;
  presentation: PresentationPayload;
  questionSnapshot: QuestionSnapshotPayload;
  startedAt: Date;
  deadlineAt: Date | null;
  idempotencyKey: string;
}

export async function createAttempt(input: CreateAttemptInput) {
  return prisma.$transaction(async (tx) => {
    const attempt = await tx.examAttempt.create({
      data: {
        examId: input.examId,
        userId: input.userId,
        universityId: input.universityId,
        mode: input.mode,
        seed: input.seed,
        presentation: input.presentation as unknown as Prisma.InputJsonValue,
        questionSnapshot: input.questionSnapshot as unknown as Prisma.InputJsonValue,
        startedAt: input.startedAt,
        deadlineAt: input.deadlineAt,
        idempotencyKey: input.idempotencyKey,
      },
    });
    await tx.attemptEvent.create({ data: { attemptId: attempt.id, type: "ATTEMPT_STARTED" } });
    return attempt;
  });
}

export async function findAttemptByIdempotencyKey(idempotencyKey: string) {
  return prisma.examAttempt.findUnique({
    where: { idempotencyKey },
    select: { id: true, mode: true, deadlineAt: true, status: true },
  });
}

export async function countSubmittedAttempts(userId: string, examId: string, mode: ExamMode) {
  return prisma.examAttempt.count({
    where: { userId, examId, mode, status: { in: ["SUBMITTED", "AUTO_SUBMITTED"] } },
  });
}

/**
 * Builds the immutable snapshot used by an attempt for presentation, practice
 * feedback and final grading. Per-examination marks (ExamQuestion.points) take
 * precedence over the question bank default so that changing an exam's marks
 * never rewrites historical attempts.
 */
export async function findQuestionSnapshot(examId: string): Promise<SnapshotQuestion[]> {
  const rows = await prisma.examQuestion.findMany({
    where: { examId, question: { status: "PUBLISHED", deletedAt: null } },
    select: {
      points: true,
      question: {
        select: {
          id: true,
          text: true,
          type: true,
          topicId: true,
          topic: { select: { name: true } },
          source: { select: { kind: true, isVerified: true } },
          correctText: true,
          correctBoolean: true,
          options: {
            select: { id: true, text: true, position: true, isCorrect: true },
            orderBy: { position: "asc" },
          },
        },
      },
    },
    orderBy: { position: "asc" },
  });
  return rows.map((row) => ({
    id: row.question.id,
    text: row.question.text,
    type: row.question.type,
    points: row.points,
    topicId: row.question.topicId,
    topicName: row.question.topic?.name ?? "General",
    sourceKind: row.question.source?.kind ?? null,
    sourceVerified: row.question.source?.isVerified ?? null,
    options: row.question.options,
    correctText: row.question.correctText,
    correctBoolean: row.question.correctBoolean,
  }));
}

export async function findAttempt(attemptId: string, userId?: string) {
  return prisma.examAttempt.findFirst({
    where: { id: attemptId, ...(userId ? { userId } : {}) },
    include: attemptInclude,
  });
}

export async function findActiveAttemptByPrefix(userId: string, examId: string, mode: ExamMode, prefix: string) {
  return prisma.examAttempt.findFirst({
    where: {
      userId,
      examId,
      mode,
      status: "IN_PROGRESS",
      idempotencyKey: { startsWith: prefix },
    },
    orderBy: { createdAt: "desc" },
  });
}

export async function countAttemptsByPrefix(userId: string, examId: string, prefix: string) {
  return prisma.examAttempt.count({
    where: { userId, examId, idempotencyKey: { startsWith: prefix } },
  });
}

export async function findLastSubmittedAttempt(userId: string, examId: string) {
  return prisma.examAttempt.findFirst({
    where: { userId, examId, status: { in: ["SUBMITTED", "AUTO_SUBMITTED"] } },
    orderBy: { submittedAt: "desc" },
    select: { id: true, submittedAt: true },
  });
}

export async function updateAttempt(
  attemptId: string,
  data: {
    status?: "IN_PROGRESS" | "SUBMITTED" | "AUTO_SUBMITTED" | "CANCELLED" | "EXPIRED";
    submittedAt?: Date | null;
    timeSpentSeconds?: number;
    currentQuestionId?: string | null;
  },
) {
  return prisma.examAttempt.update({ where: { id: attemptId }, data });
}

export async function findPresentationQuestions(examId: string) {
  const rows = await prisma.examQuestion.findMany({
    where: { examId, question: { status: "PUBLISHED", deletedAt: null } },
    select: { question: { select: { id: true, options: { select: { id: true } } } } },
    orderBy: { position: "asc" },
  });
  return rows.map((row) => row.question);
}

export interface StudentQuestion {
  id: string;
  text: string;
  type: QuestionType;
  points: number;
  options: Array<{ id: string; text: string; position: number }>;
}

export async function findStudentQuestions(examId: string, presentation: PresentationPayload): Promise<StudentQuestion[]> {
  const rows = await prisma.examQuestion.findMany({
    where: { examId, question: { status: "PUBLISHED", deletedAt: null } },
    select: {
      question: {
        select: {
          id: true,
          text: true,
          type: true,
          points: true,
          options: { select: { id: true, text: true, position: true } },
        },
      },
    },
  });
  const byId = new Map(rows.map((row) => [row.question.id, row.question]));
  return presentation.questionOrder.flatMap((questionId) => {
    const question = byId.get(questionId);
    if (!question) return [];
    const optionIds = presentation.optionOrder[questionId] ?? question.options.map((option) => option.id);
    const options = optionIds.flatMap((optionId) => {
      const option = question.options.find((item) => item.id === optionId);
      return option ? [{ id: option.id, text: option.text, position: option.position }] : [];
    });
    return [{ id: question.id, text: question.text, type: question.type, points: question.points, options }];
  });
}

export interface GradingQuestion {
  id: string;
  type: QuestionType;
  points: number;
  topicId: string | null;
  topicName: string;
  sourceKind: SourceKind | null;
  sourceVerified: boolean | null;
  options: Array<{ id: string; text: string; isCorrect: boolean }>;
  correctText: string | null;
  correctBoolean: boolean | null;
}

export async function findGradingQuestions(examId: string): Promise<GradingQuestion[]> {
  const rows = await prisma.examQuestion.findMany({
    where: { examId, question: { status: "PUBLISHED", deletedAt: null } },
    select: {
      points: true,
      question: {
        select: {
          id: true,
          type: true,
          topicId: true,
          topic: { select: { name: true } },
          source: { select: { kind: true, isVerified: true } },
          correctText: true,
          correctBoolean: true,
          options: { select: { id: true, text: true, isCorrect: true } },
        },
      },
    },
    orderBy: { position: "asc" },
  });
  return rows.map((row) => ({
    id: row.question.id,
    type: row.question.type,
    points: row.points,
    topicId: row.question.topicId,
    topicName: row.question.topic?.name ?? "General",
    sourceKind: row.question.source?.kind ?? null,
    sourceVerified: row.question.source?.isVerified ?? null,
    options: row.question.options,
    correctText: row.question.correctText,
    correctBoolean: row.question.correctBoolean,
  }));
}

export async function findApprovedExplanations(questionIds: readonly string[]) {
  if (questionIds.length === 0) return [];
  return prisma.questionExplanation.findMany({
    where: { questionId: { in: [...questionIds] }, isApproved: true },
    select: {
      questionId: true,
      body: true,
      createdAt: true,
      question: { select: { source: { select: { kind: true, isVerified: true } } } },
    },
    orderBy: { createdAt: "asc" },
  });
}

export async function findApprovedExplanation(questionId: string) {
  return prisma.questionExplanation.findFirst({
    where: { questionId, isApproved: true },
    select: {
      body: true,
      question: {
        select: {
          source: { select: { kind: true, isVerified: true } },
        },
      },
    },
    orderBy: { createdAt: "asc" },
  });
}

export async function findReviewQuestions(questionIds: readonly string[]) {
  if (questionIds.length === 0) return [];
  return prisma.question.findMany({
    where: { id: { in: [...questionIds] } },
    select: {
      id: true,
      text: true,
      source: { select: { kind: true, isVerified: true, name: true } },
      options: {
        select: { id: true, text: true, isCorrect: true },
        orderBy: { position: "asc" },
      },
    },
  });
}

export async function getAnswer(attemptId: string, questionId: string) {
  return prisma.attemptAnswer.findUnique({
    where: { attemptId_questionId: { attemptId, questionId } },
  });
}

function hasAnswer(input: {
  selectedOptionIds: readonly string[];
  textAnswer?: string | null;
  booleanAnswer?: boolean | null;
}) {
  return input.selectedOptionIds.length > 0 || Boolean(input.textAnswer?.trim()) || input.booleanAnswer !== null && input.booleanAnswer !== undefined;
}

export interface GuardedSaveInput {
  attemptId: string;
  userId: string;
  questionId: string;
  selectedOptionIds: string[];
  textAnswer: string | null;
  booleanAnswer: boolean | null;
  expectedRevision?: number;
  now?: Date;
}

/**
 * Persists one answer with a row lock on the attempt and optimistic revision
 * checking. The lock serialises saves against final submission, and the
 * revision prevents a delayed request from overwriting a newer answer.
 */
export async function saveAnswerWithGuard(input: GuardedSaveInput) {
  const now = input.now ?? new Date();
  return prisma.$transaction(async (tx) => {
    // UPDATE acquires a row lock that is held until the transaction commits.
    const touched = await tx.examAttempt.updateMany({
      where: { id: input.attemptId, userId: input.userId },
      data: { updatedAt: now },
    });
    if (touched.count === 0) throw errors.notFound("Attempt not found");

    const attempt = await tx.examAttempt.findUniqueOrThrow({
      where: { id: input.attemptId },
      select: { status: true, deadlineAt: true },
    });
    if (attempt.status !== "IN_PROGRESS") throw errors.conflict("This attempt has already been submitted");
    if (isExpired(attempt.deadlineAt, now)) throw errors.examClosed();

    const existing = await tx.attemptAnswer.findUnique({
      where: { attemptId_questionId: { attemptId: input.attemptId, questionId: input.questionId } },
    });
    const currentRevision = existing?.revision ?? 0;
    if (input.expectedRevision !== undefined && input.expectedRevision !== currentRevision) {
      throw errors.conflict(
        `This answer was changed elsewhere (expected revision ${input.expectedRevision}, current ${currentRevision}). Refresh before saving.`,
      );
    }

    const revision = currentRevision + 1;
    const wasAnswered = existing ? hasAnswer(existing) : false;
    const isAnswered = hasAnswer(input);
    const saved = await tx.attemptAnswer.upsert({
      where: { attemptId_questionId: { attemptId: input.attemptId, questionId: input.questionId } },
      update: {
        selectedOptionIds: input.selectedOptionIds,
        textAnswer: input.textAnswer,
        booleanAnswer: input.booleanAnswer,
        visited: true,
        revision,
        answeredAt: isAnswered ? now : null,
      },
      create: {
        attemptId: input.attemptId,
        questionId: input.questionId,
        selectedOptionIds: input.selectedOptionIds,
        textAnswer: input.textAnswer,
        booleanAnswer: input.booleanAnswer,
        visited: true,
        revision,
        answeredAt: isAnswered ? now : null,
      },
    });

    return {
      revision: saved.revision,
      savedAt: saved.updatedAt,
      wasAnswered,
      isAnswered,
      flagged: saved.flagged,
      feedbackRevealedAt: saved.feedbackRevealedAt,
    };
  });
}

export async function markAnswerChecked(attemptId: string, questionId: string, now = new Date()) {
  await prisma.attemptAnswer.updateMany({
    where: { attemptId, questionId },
    data: { feedbackRevealedAt: now },
  });
  return now;
}

export async function setFlag(attemptId: string, questionId: string, flagged: boolean) {
  return prisma.attemptAnswer.upsert({
    where: { attemptId_questionId: { attemptId, questionId } },
    update: { flagged, visited: true },
    create: { attemptId, questionId, flagged, visited: true },
  });
}

export async function markVisited(attemptId: string, questionId: string) {
  return prisma.attemptAnswer.upsert({
    where: { attemptId_questionId: { attemptId, questionId } },
    update: { visited: true },
    create: { attemptId, questionId, visited: true },
  });
}

export async function createEvent(input: {
  attemptId: string;
  type: AttemptEventType;
  questionId?: string;
  payload?: Prisma.InputJsonValue;
  ipAddress?: string;
}) {
  return prisma.attemptEvent.create({
    data: {
      attemptId: input.attemptId,
      type: input.type,
      questionId: input.questionId,
      payload: input.payload,
      ipAddress: input.ipAddress,
    },
  });
}

export interface SubmissionCore {
  status: "SUBMITTED" | "AUTO_SUBMITTED";
  timeSpentSeconds: number;
  totalMarks: number;
  obtainedMarks: number;
  percentage: number;
  correctCount: number;
  incorrectCount: number;
  unansweredCount: number;
  passed: boolean | null;
  breakdown: Prisma.InputJsonValue;
}

export interface FinalizeAttemptInput {
  attemptId: string;
  userId: string;
  now?: Date;
  build: (context: {
    attempt: AttemptRecord;
    answers: AttemptRecord["answers"];
    now: Date;
    timedOut: boolean;
  }) => SubmissionCore;
}

/**
 * Finalises an attempt inside a single transaction. The attempt row is locked
 * first, so a concurrent save or submit serialises behind it: either the save
 * commits before grading, or it is rejected once the status changes. A second
 * submission observes the unique result and returns it instead of grading again.
 */
export async function finalizeSubmission(input: FinalizeAttemptInput) {
  const now = input.now ?? new Date();
  return prisma.$transaction(
    async (tx) => {
      const touched = await tx.examAttempt.updateMany({
        where: { id: input.attemptId, userId: input.userId },
        data: { updatedAt: now },
      });
      if (touched.count === 0) throw errors.notFound("Attempt not found");

      const attempt = await tx.examAttempt.findUniqueOrThrow({
        where: { id: input.attemptId },
        include: attemptInclude,
      });

      const existing = await tx.examResult.findUnique({
        where: { attemptId: input.attemptId },
        select: { id: true },
      });
      if (existing) return { duplicate: true, resultId: existing.id, status: attempt.status };
      if (attempt.status !== "IN_PROGRESS") {
        return { duplicate: true, resultId: null, status: attempt.status };
      }

      const timedOut = isExpired(attempt.deadlineAt, now);
      const core = input.build({ attempt, answers: attempt.answers, now, timedOut });

      await tx.examAttempt.update({
        where: { id: input.attemptId },
        data: {
          status: core.status,
          submittedAt: now,
          timeSpentSeconds: core.timeSpentSeconds,
        },
      });

      const result = await tx.examResult.create({
        data: {
          attemptId: input.attemptId,
          examId: attempt.examId,
          userId: input.userId,
          totalMarks: core.totalMarks,
          obtainedMarks: core.obtainedMarks,
          percentage: core.percentage,
          correctCount: core.correctCount,
          incorrectCount: core.incorrectCount,
          unansweredCount: core.unansweredCount,
          passed: core.passed,
          timeSpentSeconds: core.timeSpentSeconds,
          breakdown: core.breakdown,
        },
      });

      await tx.attemptEvent.create({
        data: {
          attemptId: input.attemptId,
          type: core.status === "AUTO_SUBMITTED" ? "TIMEOUT" : "SUBMITTED",
          payload: { resultId: result.id, percentage: core.percentage } satisfies Prisma.InputJsonValue,
        },
      });
      await tx.learningActivity.create({
        data: {
          userId: input.userId,
          universityId: attempt.universityId,
          type: "EXAM_COMPLETED",
          entityType: "ExamResult",
          entityId: result.id,
          metadata: { examId: attempt.examId, percentage: core.percentage } satisfies Prisma.InputJsonValue,
        },
      });

      const prior = await tx.examResult.aggregate({
        where: { userId: input.userId, createdAt: { lt: now } },
        _avg: { percentage: true },
        _count: true,
      });
      const priorCount = prior._count;
      const averageScore = priorCount
        ? ((prior._avg.percentage ?? 0) * priorCount + core.percentage) / (priorCount + 1)
        : core.percentage;

      await tx.dailyProgress.upsert({
        where: { userId_date: { userId: input.userId, date: new Date(now.toISOString().slice(0, 10)) } },
        update: {
          examsCompleted: { increment: 1 },
          averageScore,
        },
        create: {
          userId: input.userId,
          date: new Date(now.toISOString().slice(0, 10)),
          examsCompleted: 1,
          averageScore,
        },
      });

      return { duplicate: false, resultId: result.id, status: core.status };
    },
    { maxWait: 10_000, timeout: 30_000 },
  );
}

export async function findResultByAttempt(attemptId: string) {
  return prisma.examResult.findUnique({ where: { attemptId }, select: { id: true } });
}

export async function findResult(resultId: string, userId?: string) {
  return prisma.examResult.findFirst({
    where: { id: resultId, ...(userId ? { userId } : {}) },
    include: {
      exam: {
        select: {
          id: true,
          title: true,
          category: true,
          passMarkPercent: true,
          course: { select: { id: true, code: true, title: true } },
          university: { select: { id: true, name: true, shortName: true } },
        },
      },
      attempt: { select: { id: true, mode: true, startedAt: true, submittedAt: true, status: true } },
    },
  });
}

export async function listResults(
  userId: string,
  examId?: string,
  limit = 20,
  mode?: ExamMode,
) {
  return prisma.examResult.findMany({
    where: {
      userId,
      ...(examId ? { examId } : {}),
      ...(mode ? { attempt: { mode } } : {}),
    },
    include: {
      exam: { select: { id: true, title: true, course: { select: { code: true, title: true } } } },
      attempt: { select: { mode: true, status: true, submittedAt: true } },
    },
    orderBy: { createdAt: "desc" },
    take: limit,
  });
}

export async function findExpiredTimedAttempts(limit = 20) {
  return prisma.examAttempt.findMany({
    where: {
      mode: "TIMED",
      status: "IN_PROGRESS",
      deadlineAt: { lte: new Date() },
    },
    take: limit,
    select: { id: true, userId: true },
  });
}

export async function findEnrollment(userId: string, universityId: string) {
  return prisma.studentEnrollment.findFirst({
    where: { userId, universityId, status: { in: ["ACTIVE", "GRADUATED"] } },
    select: { id: true },
  });
}

export async function incrementDailyQuestionCount(userId: string) {
  const date = new Date(new Date().toISOString().slice(0, 10));
  return prisma.dailyProgress.upsert({
    where: { userId_date: { userId, date } },
    update: { questionsAnswered: { increment: 1 } },
    create: { userId, date, questionsAnswered: 1 },
  });
}

export async function findInviteAccess(userId: string, examId: string) {
  return prisma.examAccess.findFirst({
    where: {
      examId,
      isAllowed: true,
      OR: [{ userId }, { userId: null, roleId: null, universityId: null }],
      AND: [{ OR: [{ expiresAt: null }, { expiresAt: { gt: new Date() } }] }],
    },
    select: { id: true },
  });
}
