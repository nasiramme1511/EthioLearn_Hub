import type { AttemptStatus, ExamMode } from "@/generated/prisma/client";
import { Prisma } from "@/generated/prisma/client";
import { getExamDetail } from "@/modules/academic/services/catalog-service";
import { gradeAnswer, type SubmittedAnswer } from "@/modules/questions/domain/grading";
import { assertNoAnswers, type StudentQuestion } from "@/modules/questions/domain/projection";
import { randomSeed } from "@/modules/questions/domain/random";
import { buildWeakTopics, passStatus, sourceLabel, suggestedNextPractice } from "@/modules/results/domain/analysis";
import * as entitlementService from "@/modules/subscriptions/services/entitlement-service";
import { usagePeriodKey } from "@/modules/subscriptions/domain/entitlements";
import { errors } from "@/lib/validation/errors";
import {
  buildPresentation,
  computeDeadline,
  isExpired,
  timeSpentSeconds,
  type AttemptPresentation,
} from "../domain/attempt-rules";
import { validateAttemptAnswer } from "../domain/answer-rules";
import * as repository from "../repositories/attempt-repository";

type PresentationPayload = repository.PresentationPayload;
type QuestionSnapshotPayload = repository.QuestionSnapshotPayload;
type SnapshotQuestion = repository.SnapshotQuestion;

export interface StartAttemptResult {
  attemptId: string;
  resumed: boolean;
  mode: ExamMode;
  deadlineAt: string | null;
}

export interface AnswerState {
  selectedOptionIds: string[];
  textAnswer: string | null;
  booleanAnswer: boolean | null;
  flagged: boolean;
  visited: boolean;
  answered: boolean;
}

export interface AttemptState {
  attempt: {
    id: string;
    examId: string;
    examTitle: string;
    courseCode: string;
    courseTitle: string;
    universityName: string;
    mode: ExamMode;
    status: AttemptStatus;
    currentQuestionId: string | null;
    deadlineAt: string | null;
    startedAt: string;
  };
  questions: StudentQuestion[];
  answers: Record<string, AnswerState>;
  serverNow: string;
}

function prefixFor(userId: string, examId: string, mode: ExamMode, topicId?: string) {
  const base = `${mode === "PRACTICE" ? "practice" : "timed"}:${userId}:${examId}`;
  return topicId && mode === "PRACTICE" ? `${base}:topic:${topicId}:` : `${base}:`;
}

function hasAnswer(answer: SubmittedAnswer) {
  return answer.selectedOptionIds.length > 0 || Boolean(answer.textAnswer) || answer.booleanAnswer !== null;
}

function parsePresentation(value: Prisma.JsonValue | null, examId: string): PresentationPayload {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    throw errors.badRequest("Attempt presentation is invalid");
  }
  const candidate = value as unknown as Partial<AttemptPresentation> & { examId?: string };
  if (!Array.isArray(candidate.questionOrder) || !candidate.optionOrder || typeof candidate.seed !== "number") {
    throw errors.badRequest("Attempt presentation is invalid");
  }
  return {
    version: 1,
    seed: candidate.seed,
    questionOrder: candidate.questionOrder.filter((id): id is string => typeof id === "string"),
    optionOrder: candidate.optionOrder as Record<string, string[]>,
    examId: candidate.examId ?? examId,
  };
}

function isSnapshotQuestion(value: unknown): value is SnapshotQuestion {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const row = value as Partial<SnapshotQuestion>;
  return (
    typeof row.id === "string" &&
    typeof row.text === "string" &&
    typeof row.type === "string" &&
    typeof row.points === "number" &&
    Array.isArray(row.options)
  );
}

function parseQuestionSnapshot(value: Prisma.JsonValue | null, examId: string): QuestionSnapshotPayload | null {
  if (!value) return null;
  if (typeof value !== "object" || Array.isArray(value)) {
    throw errors.badRequest("Attempt question snapshot is invalid");
  }
  const candidate = value as unknown as Partial<QuestionSnapshotPayload>;
  if (candidate.version !== 1 || !Array.isArray(candidate.questions) || !candidate.questions.every(isSnapshotQuestion)) {
    throw errors.badRequest("Attempt question snapshot is invalid");
  }
  return { version: 1, examId: candidate.examId ?? examId, questions: candidate.questions };
}

function snapshotToStudentQuestions(
  snapshot: QuestionSnapshotPayload,
  presentation: PresentationPayload,
): StudentQuestion[] {
  const byId = new Map(snapshot.questions.map((question) => [question.id, question]));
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

function snapshotToGradingQuestions(snapshot: QuestionSnapshotPayload): repository.GradingQuestion[] {
  return snapshot.questions.map((question) => ({
    id: question.id,
    type: question.type,
    points: question.points,
    topicId: question.topicId,
    topicName: question.topicName,
    sourceKind: question.sourceKind,
    sourceVerified: question.sourceVerified,
    options: question.options,
    correctText: question.correctText,
    correctBoolean: question.correctBoolean,
  }));
}

async function gradingQuestionsForAttempt(
  attempt: NonNullable<Awaited<ReturnType<typeof repository.findAttempt>>>,
): Promise<repository.GradingQuestion[]> {
  const snapshot = parseQuestionSnapshot(attempt.questionSnapshot as Prisma.JsonValue | null, attempt.examId);
  return snapshot ? snapshotToGradingQuestions(snapshot) : repository.findGradingQuestions(attempt.examId);
}

async function assertAccessPolicy(userId: string, exam: Awaited<ReturnType<typeof getExamDetail>>) {
  if (exam.accessPolicy === "SUBSCRIPTION") {
    await entitlementService.assertFeature(userId, entitlementService.FEATURE_KEYS.fullArchive);
  }
  if (exam.accessPolicy === "ENROLLED") {
    const enrollment = await repository.findEnrollment(userId, exam.university.id);
    if (!enrollment) throw errors.forbidden("This examination is available to enrolled students of this university");
  }
  if (exam.accessPolicy === "INVITE_ONLY") {
    const access = await repository.findInviteAccess(userId, exam.id);
    if (!access) throw errors.forbidden("This examination requires an invitation");
  }
}

async function assertRetakePolicy(userId: string, exam: Awaited<ReturnType<typeof getExamDetail>>) {
  const last = await repository.findLastSubmittedAttempt(userId, exam.id);
  if (!last) return;
  if (exam.retakeCooldownHours) {
    const availableAt = new Date(last.submittedAt!.getTime() + exam.retakeCooldownHours * 3_600_000);
    if (availableAt > new Date()) {
      throw errors.conflict(`You can retake this examination after ${availableAt.toISOString()}`);
    }
  }
}

function assertEditable(attempt: NonNullable<Awaited<ReturnType<typeof repository.findAttempt>>>) {
  if (attempt.status !== "IN_PROGRESS") throw errors.conflict("This attempt has already been submitted");
  if (isExpired(attempt.deadlineAt)) throw errors.examClosed();
}

export async function startAttempt(
  userId: string,
  examId: string,
  mode: ExamMode,
  topicId?: string,
): Promise<StartAttemptResult> {
  const exam = await getExamDetail(examId);
  if (exam.availability === "CLOSED" || exam.availability === "NOT_PUBLISHED") {
    throw errors.examClosed("This examination is no longer accepting attempts");
  }
  if (exam.availability === "UPCOMING") {
    throw errors.conflict("This examination has not opened yet");
  }
  await entitlementService.assertExamAccess(userId, exam);
  await assertAccessPolicy(userId, exam);
  await assertRetakePolicy(userId, exam);

  const scopedTopicId = mode === "PRACTICE" ? topicId : undefined;
  const prefix = prefixFor(userId, examId, mode, scopedTopicId);
  const active = await repository.findActiveAttemptByPrefix(userId, examId, mode, prefix);
  if (active) {
    return {
      attemptId: active.id,
      resumed: true,
      mode,
      deadlineAt: active.deadlineAt?.toISOString() ?? null,
    };
  }

  const allQuestions = await repository.findQuestionSnapshot(examId);
  const questions = scopedTopicId ? allQuestions.filter((q) => q.topicId === scopedTopicId) : allQuestions;
  if (questions.length === 0) {
    throw errors.badRequest(
      scopedTopicId
        ? "This examination has no approved questions for the selected topic"
        : "This examination has no approved questions yet",
    );
  }

  const count = await repository.countAttemptsByPrefix(userId, examId, prefix);
  const seed = randomSeed();
  const presentation: PresentationPayload = { ...buildPresentation(questions, seed), examId };
  const questionSnapshot: QuestionSnapshotPayload = { version: 1, examId, questions };
  const startedAt = new Date();
  const attempt = await repository.createAttempt({
    examId,
    userId,
    universityId: exam.university.id,
    mode,
    seed,
    presentation,
    questionSnapshot,
    startedAt,
    deadlineAt: mode === "TIMED" ? computeDeadline(startedAt, exam.durationMinutes) : null,
    idempotencyKey: `${prefix}${count + 1}`,
  });
  await repository.createEvent({ attemptId: attempt.id, type: "ATTEMPT_STARTED" });

  return {
    attemptId: attempt.id,
    resumed: false,
    mode,
    deadlineAt: attempt.deadlineAt?.toISOString() ?? null,
  };
}

export async function restartPractice(userId: string, examId: string, topicId?: string) {
  const prefix = prefixFor(userId, examId, "PRACTICE", topicId);
  const active = await repository.findActiveAttemptByPrefix(userId, examId, "PRACTICE", prefix);
  if (active) await repository.updateAttempt(active.id, { status: "CANCELLED" });
  return startAttempt(userId, examId, "PRACTICE", topicId);
}

export async function getAttemptState(attemptId: string, userId: string): Promise<AttemptState> {
  let attempt = await repository.findAttempt(attemptId, userId);
  if (!attempt) throw errors.notFound("Attempt not found");

  if (attempt.status === "IN_PROGRESS" && isExpired(attempt.deadlineAt)) {
    await submitAttempt(attemptId, userId);
    attempt = await repository.findAttempt(attemptId, userId);
    if (!attempt) throw errors.notFound("Attempt not found");
  }

  const presentation = parsePresentation(attempt.presentation as Prisma.JsonValue | null, attempt.examId);
  const snapshot = parseQuestionSnapshot(attempt.questionSnapshot as Prisma.JsonValue | null, attempt.examId);
  const questions = snapshot
    ? snapshotToStudentQuestions(snapshot, presentation)
    : await repository.findStudentQuestions(attempt.examId, presentation);
  assertNoAnswers(questions);
  const answers = Object.fromEntries(
    attempt.answers.map((answer) => [
      answer.questionId,
      {
        selectedOptionIds: answer.selectedOptionIds,
        textAnswer: answer.textAnswer,
        booleanAnswer: answer.booleanAnswer,
        flagged: answer.flagged,
        visited: answer.visited,
        answered: hasAnswer({
          selectedOptionIds: answer.selectedOptionIds,
          textAnswer: answer.textAnswer,
          booleanAnswer: answer.booleanAnswer,
        }),
      } satisfies AnswerState,
    ]),
  );

  return {
    attempt: {
      id: attempt.id,
      examId: attempt.examId,
      examTitle: attempt.exam.title,
      courseCode: attempt.exam.course.code,
      courseTitle: attempt.exam.course.title,
      universityName: attempt.exam.university.name,
      mode: attempt.mode,
      status: attempt.status,
      currentQuestionId: attempt.currentQuestionId,
      deadlineAt: attempt.deadlineAt?.toISOString() ?? null,
      startedAt: attempt.startedAt.toISOString(),
    },
    questions,
    answers,
    serverNow: new Date().toISOString(),
  };
}

export async function saveAnswer(input: {
  attemptId: string;
  userId: string;
  questionId: string;
  selectedOptionIds: string[];
  textAnswer?: string | null;
  booleanAnswer?: boolean | null;
  expectedRevision?: number;
}) {
  const attempt = await repository.findAttempt(input.attemptId, input.userId);
  if (!attempt) throw errors.notFound("Attempt not found");
  assertEditable(attempt);
  const presentation = parsePresentation(attempt.presentation as Prisma.JsonValue | null, attempt.examId);
  if (!presentation.questionOrder.includes(input.questionId)) {
    throw errors.badRequest("Question does not belong to this attempt");
  }

  const snapshot = parseQuestionSnapshot(attempt.questionSnapshot as Prisma.JsonValue | null, attempt.examId);
  const studentQuestions = snapshot
    ? snapshotToStudentQuestions(snapshot, presentation)
    : await repository.findStudentQuestions(attempt.examId, presentation);
  const targetQuestion = studentQuestions.find((q) => q.id === input.questionId);
  if (!targetQuestion) throw errors.badRequest("Question does not belong to this attempt");

  let normalized;
  try {
    normalized = validateAttemptAnswer(targetQuestion, {
      selectedOptionIds: input.selectedOptionIds,
      textAnswer: input.textAnswer,
      booleanAnswer: input.booleanAnswer,
    });
  } catch (err) {
    throw errors.badRequest(err instanceof Error ? err.message : "Invalid answer payload");
  }

  const existingAnswer = attempt.answers.find((answer) => answer.questionId === input.questionId);
  const reservePracticeUsage =
    attempt.mode === "PRACTICE" &&
    !hasAnswer({
      selectedOptionIds: existingAnswer?.selectedOptionIds ?? [],
      textAnswer: existingAnswer?.textAnswer,
      booleanAnswer: existingAnswer?.booleanAnswer ?? null,
    }) &&
    hasAnswer(normalized);
  const practicePeriodKey = usagePeriodKey("DAILY");
  if (reservePracticeUsage) {
    await entitlementService.consumeFeature(input.userId, entitlementService.FEATURE_KEYS.practicePerDay, practicePeriodKey);
  }

  let saved: Awaited<ReturnType<typeof repository.saveAnswerWithGuard>>;
  try {
    saved = await repository.saveAnswerWithGuard({
      attemptId: input.attemptId,
      userId: input.userId,
      questionId: input.questionId,
      selectedOptionIds: normalized.selectedOptionIds,
      textAnswer: normalized.textAnswer,
      booleanAnswer: normalized.booleanAnswer,
      expectedRevision: input.expectedRevision,
    });
  } catch (error) {
    if (reservePracticeUsage) {
      await entitlementService.releaseFeature(input.userId, entitlementService.FEATURE_KEYS.practicePerDay, practicePeriodKey);
    }
    throw error;
  }

  if (reservePracticeUsage && saved.wasAnswered) {
    await entitlementService.releaseFeature(input.userId, entitlementService.FEATURE_KEYS.practicePerDay, practicePeriodKey);
  }

  if (!saved.wasAnswered && saved.isAnswered) {
    await repository.incrementDailyQuestionCount(input.userId);
  }

  await repository.createEvent({
    attemptId: input.attemptId,
    type: "ANSWER_SAVED",
    questionId: input.questionId,
  });
  return { saved: true, revision: saved.revision, savedAt: saved.savedAt.toISOString() };
}

export async function checkPracticeAnswer(input: {
  attemptId: string;
  userId: string;
  questionId: string;
  submitted: boolean;
}) {
  if (!input.submitted) throw errors.badRequest("An answer must be submitted before feedback is revealed");
  const attempt = await repository.findAttempt(input.attemptId, input.userId);
  if (!attempt) throw errors.notFound("Attempt not found");
  if (attempt.mode !== "PRACTICE") throw errors.badRequest("Feedback is available only in practice mode");
  if (attempt.status !== "IN_PROGRESS") throw errors.conflict("This attempt has already been submitted");

  const answer = await repository.getAnswer(input.attemptId, input.questionId);
  if (!answer || !hasAnswer(answer)) throw errors.badRequest("Submit an answer before requesting feedback");
  const question = (await gradingQuestionsForAttempt(attempt)).find((item) => item.id === input.questionId);
  if (!question) throw errors.notFound("Question not found");

  const grade = gradeAnswer(question, answer);
  const entitlement = await entitlementService.getEntitlements(input.userId);
  const detailed = entitlement.features[entitlementService.FEATURE_KEYS.detailedExplanations]?.enabled ?? false;
  const explanation = detailed ? await repository.findApprovedExplanation(input.questionId) : null;

  await repository.markAnswerChecked(attempt.id, input.questionId);
  await repository.createEvent({
    attemptId: attempt.id,
    type: "ANSWER_SAVED",
    questionId: input.questionId,
    payload: { checked: true, correct: grade.correct } satisfies Prisma.InputJsonValue,
  });

  return {
    correct: grade.correct,
    correctOptionIds: grade.isCorrectOptionIds,
    earnedPoints: grade.earnedPoints,
    explanation: explanation?.body ?? null,
    feedback: grade.correct ? "Correct" : "Not quite — review the explanation before moving on.",
  };
}

export async function toggleFlag(input: {
  attemptId: string;
  userId: string;
  questionId: string;
  flagged: boolean;
}) {
  const attempt = await repository.findAttempt(input.attemptId, input.userId);
  if (!attempt) throw errors.notFound("Attempt not found");
  assertEditable(attempt);
  const presentation = parsePresentation(attempt.presentation as Prisma.JsonValue | null, attempt.examId);
  if (!presentation.questionOrder.includes(input.questionId)) throw errors.badRequest("Question does not belong to this attempt");
  await repository.setFlag(input.attemptId, input.questionId, input.flagged);
  await repository.createEvent({
    attemptId: input.attemptId,
    type: input.flagged ? "QUESTION_FLAGGED" : "QUESTION_UNFLAGGED",
    questionId: input.questionId,
  });
  return { flagged: input.flagged };
}

export async function setCurrentQuestion(input: {
  attemptId: string;
  userId: string;
  questionId: string;
}) {
  const attempt = await repository.findAttempt(input.attemptId, input.userId);
  if (!attempt) throw errors.notFound("Attempt not found");
  assertEditable(attempt);
  const presentation = parsePresentation(attempt.presentation as Prisma.JsonValue | null, attempt.examId);
  if (!presentation.questionOrder.includes(input.questionId)) {
    throw errors.badRequest("Question does not belong to this attempt");
  }
  await repository.markVisited(input.attemptId, input.questionId);
  await repository.updateAttempt(input.attemptId, { currentQuestionId: input.questionId });
  return { currentQuestionId: input.questionId };
}

export async function heartbeat(attemptId: string, userId: string) {
  const attempt = await repository.findAttempt(attemptId, userId);
  if (!attempt) throw errors.notFound("Attempt not found");
  if (attempt.status === "IN_PROGRESS") {
    await repository.createEvent({ attemptId, type: "HEARTBEAT" });
  }
  return { ok: true };
}

export async function submitAttempt(attemptId: string, userId: string) {
  const attempt = await repository.findAttempt(attemptId, userId);
  if (!attempt) throw errors.notFound("Attempt not found");
  if (attempt.status !== "IN_PROGRESS") {
    const existing = await repository.findResultByAttempt(attemptId);
    return { resultId: existing?.id ?? null, duplicate: true };
  }

  const questions = await gradingQuestionsForAttempt(attempt);
  const explanations = new Map(
    await Promise.all(
      questions.map(async (q) => [q.id, await repository.findApprovedExplanation(q.id)] as const),
    ),
  );

  const finalized = await repository.finalizeSubmission({
    attemptId,
    userId,
    build: ({ attempt: lockedAttempt, answers: lockedAnswers, now, timedOut }) => {
      const savedAnswers = new Map(lockedAnswers.map((answer) => [answer.questionId, answer]));
      const topicStats = new Map<string, { topicId: string | null; topicName: string; correct: number; total: number }>();
      const review: Array<Record<string, unknown>> = [];

      let obtainedMarks = 0;
      let correctCount = 0;
      let incorrectCount = 0;
      let unansweredCount = 0;

      for (const question of questions) {
        const saved = savedAnswers.get(question.id);
        const submitted: SubmittedAnswer = {
          selectedOptionIds: saved?.selectedOptionIds ?? [],
          textAnswer: saved?.textAnswer ?? null,
          booleanAnswer: saved?.booleanAnswer ?? null,
        };
        const answered = hasAnswer(submitted);
        const grade = gradeAnswer(question, submitted);
        obtainedMarks += grade.earnedPoints;
        if (grade.correct) correctCount += 1;
        else if (answered) incorrectCount += 1;
        else unansweredCount += 1;

        const key = question.topicId ?? "general";
        const stats = topicStats.get(key) ?? {
          topicId: question.topicId,
          topicName: question.topicName,
          correct: 0,
          total: 0,
        };
        stats.total += 1;
        if (grade.correct) stats.correct += 1;
        topicStats.set(key, stats);

        const explanation = explanations.get(question.id) ?? null;
        review.push({
          questionId: question.id,
          topicId: question.topicId,
          topicName: question.topicName,
          correct: grade.correct,
          answered,
          earnedPoints: grade.earnedPoints,
          possiblePoints: question.points,
          selectedOptionIds: submitted.selectedOptionIds,
          correctOptionIds: grade.isCorrectOptionIds,
          explanation: explanation?.body ?? null,
          explanationLabel: explanation
            ? sourceLabel(explanation.question.source?.kind, explanation.question.source?.isVerified)
            : null,
          sourceLabel: sourceLabel(question.sourceKind, question.sourceVerified),
        });
      }

      const totalMarks = questions.reduce((sum, question) => sum + question.points, 0);
      const percentage = totalMarks === 0 ? 0 : Math.round((obtainedMarks / totalMarks) * 10_000) / 100;
      const topics = Array.from(topicStats.values()).map((stats) => ({
        ...stats,
        percentage: stats.total === 0 ? 0 : Math.round((stats.correct / stats.total) * 100),
      }));
      const weakTopics = buildWeakTopics(topics);
      const breakdown = {
        topics,
        weakTopics,
        questions: review,
        suggestion: suggestedNextPractice(weakTopics, lockedAttempt.exam.courseId, lockedAttempt.examId),
      } as unknown as Prisma.InputJsonValue;

      return {
        status: timedOut ? "AUTO_SUBMITTED" : "SUBMITTED",
        timeSpentSeconds: timeSpentSeconds(lockedAttempt.startedAt, now),
        totalMarks,
        obtainedMarks,
        percentage,
        correctCount,
        incorrectCount,
        unansweredCount,
        passed: passStatus(percentage, lockedAttempt.exam.passMarkPercent),
        breakdown,
      };
    },
  });
  return { resultId: finalized.resultId, duplicate: finalized.duplicate };
}

export async function autoSubmitExpiredAttempts() {
  const expired = await repository.findExpiredTimedAttempts(50);
  const processed: string[] = [];
  for (const item of expired) {
    await submitAttempt(item.id, item.userId);
    processed.push(item.id);
  }
  return processed;
}
