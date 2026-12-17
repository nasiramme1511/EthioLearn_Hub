import type { ExamMode, Prisma } from "@/generated/prisma/client";
import { errors } from "@/lib/validation/errors";
import * as repository from "@/modules/examinations/repositories/attempt-repository";
import { sourceLabel, type TopicPerformance, type WeakTopic } from "../domain/analysis";

export interface ReviewOption {
  id: string;
  text: string;
  isCorrect: boolean;
}

export interface ReviewQuestion {
  questionId: string;
  questionText: string;
  topicId: string | null;
  topicName: string;
  correct: boolean;
  answered: boolean;
  earnedPoints: number;
  possiblePoints: number;
  selectedOptionIds: string[];
  correctOptionIds: string[];
  selectedOptionTexts: string[];
  correctOptionTexts: string[];
  options: ReviewOption[];
  explanation: string | null;
  explanationLabel: string | null;
  sourceLabel: string;
}

export interface ResultDetail {
  id: string;
  exam: {
    id: string;
    title: string;
    category: string;
    passMarkPercent: number | null;
    course: { id: string; code: string; title: string };
    university: { id: string; name: string; shortName: string | null };
  };
  attempt: {
    id: string;
    mode: string;
    status: string;
    startedAt: string;
    submittedAt: string | null;
  };
  totalMarks: number;
  obtainedMarks: number;
  percentage: number;
  correctCount: number;
  incorrectCount: number;
  unansweredCount: number;
  passed: boolean | null;
  timeSpentSeconds: number;
  createdAt: string;
  topics: TopicPerformance[];
  weakTopics: WeakTopic[];
  questions: ReviewQuestion[];
  suggestion: {
    examId: string;
    courseId: string;
    topicId: string | null;
    label: string;
    reason: string;
  };
}

function readBreakdown(value: Prisma.JsonValue | null) {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    return { topics: [] as TopicPerformance[], weakTopics: [] as WeakTopic[], questions: [] as ReviewQuestion[], suggestion: null };
  }
  const raw = value as Record<string, unknown>;
  return {
    topics: Array.isArray(raw.topics) ? (raw.topics as TopicPerformance[]) : [],
    weakTopics: Array.isArray(raw.weakTopics) ? (raw.weakTopics as WeakTopic[]) : [],
    questions: Array.isArray(raw.questions) ? (raw.questions as ReviewQuestion[]) : [],
    suggestion: (raw.suggestion ?? null) as ResultDetail["suggestion"] | null,
  };
}

async function enrichQuestions(saved: readonly ReviewQuestion[]) {
  const details = await repository.findReviewQuestions(saved.map((item) => item.questionId));
  const byId = new Map(details.map((item) => [item.id, item]));
  return saved.map((item) => {
    const detail = byId.get(item.questionId);
    const options: ReviewOption[] = detail?.options ?? [];
    const selected = new Set(item.selectedOptionIds);
    const correct = new Set(item.correctOptionIds);
    return {
      ...item,
      questionText: detail?.text ?? "Question unavailable",
      options,
      selectedOptionTexts: options.filter((option) => selected.has(option.id)).map((option) => option.text),
      correctOptionTexts: options.filter((option) => correct.has(option.id)).map((option) => option.text),
      sourceLabel: item.sourceLabel ?? sourceLabel(detail?.source?.kind, detail?.source?.isVerified),
    } satisfies ReviewQuestion;
  });
}

export async function getResult(userId: string, resultId: string): Promise<ResultDetail> {
  const result = await repository.findResult(resultId, userId);
  if (!result) throw errors.notFound("Result not found");
  const breakdown = readBreakdown(result.breakdown);
  const fallback = {
    examId: result.examId,
    courseId: result.exam.course.id,
    topicId: null,
    label: "Retake this exam",
    reason: "Complete another attempt to track improvement.",
  };

  return {
    id: result.id,
    exam: result.exam,
    attempt: {
      id: result.attempt.id,
      mode: result.attempt.mode,
      status: result.attempt.status,
      startedAt: result.attempt.startedAt.toISOString(),
      submittedAt: result.attempt.submittedAt?.toISOString() ?? null,
    },
    totalMarks: result.totalMarks,
    obtainedMarks: result.obtainedMarks,
    percentage: result.percentage,
    correctCount: result.correctCount,
    incorrectCount: result.incorrectCount,
    unansweredCount: result.unansweredCount,
    passed: result.passed,
    timeSpentSeconds: result.timeSpentSeconds,
    createdAt: result.createdAt.toISOString(),
    topics: breakdown.topics,
    weakTopics: breakdown.weakTopics,
    questions: await enrichQuestions(breakdown.questions),
    suggestion: breakdown.suggestion ?? fallback,
  };
}

export async function getResultByAttempt(userId: string, attemptId: string) {
  const result = await repository.findResultByAttempt(attemptId);
  if (!result) return null;
  return getResult(userId, result.id);
}

export async function listHistory(userId: string, examId?: string, mode?: ExamMode) {
  const results = await repository.listResults(userId, examId, 50, mode);
  return results.map((result) => ({
    id: result.id,
    examId: result.examId,
    examTitle: result.exam.title,
    courseCode: result.exam.course.code,
    courseTitle: result.exam.course.title,
    mode: result.attempt.mode,
    percentage: result.percentage,
    obtainedMarks: result.obtainedMarks,
    totalMarks: result.totalMarks,
    passed: result.passed,
    timeSpentSeconds: result.timeSpentSeconds,
    createdAt: result.createdAt.toISOString(),
  }));
}
