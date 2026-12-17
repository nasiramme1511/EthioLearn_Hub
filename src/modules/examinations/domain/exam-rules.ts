import type { ExamStatus, QuestionStatus } from "@/generated/prisma/client";
import { errors } from "@/lib/validation/errors";

export type ExamAvailability = "AVAILABLE" | "UPCOMING" | "CLOSED" | "NOT_PUBLISHED";

export interface AvailabilityInput {
  status: ExamStatus;
  startsAt: Date | null;
  endsAt: Date | null;
}

/**
 * Availability is derived on the server from the publication state and the
 * optional availability window. Draft and archived examinations are never
 * considered available to students.
 */
export function computeExamAvailability(exam: AvailabilityInput, now = new Date()): ExamAvailability {
  if (exam.status !== "PUBLISHED") return "NOT_PUBLISHED";
  if (exam.startsAt && exam.startsAt.getTime() > now.getTime()) return "UPCOMING";
  if (exam.endsAt && exam.endsAt.getTime() <= now.getTime()) return "CLOSED";
  return "AVAILABLE";
}

const examTransitions: Record<ExamStatus, readonly ExamStatus[]> = {
  DRAFT: ["PENDING_REVIEW", "PUBLISHED", "ARCHIVED"],
  PENDING_REVIEW: ["DRAFT", "PUBLISHED", "ARCHIVED"],
  PUBLISHED: ["DRAFT", "ARCHIVED"],
  ARCHIVED: ["DRAFT"],
};

export function canTransitionExam(from: ExamStatus, to: ExamStatus) {
  return examTransitions[from].includes(to);
}

export function assertExamStatusTransition(from: ExamStatus, to: ExamStatus) {
  if (from === to) return;
  if (!canTransitionExam(from, to)) {
    throw errors.badRequest(`An examination in ${from} status cannot move to ${to}`);
  }
}

/**
 * Question composition, ordering and per-question marks may only change while
 * the examination is a draft. Published examinations must be unpublished first
 * so that attempts already started against the published version remain intact.
 */
export function assertExamStructurallyEditable(status: ExamStatus) {
  if (status !== "DRAFT") {
    throw errors.conflict("Unpublish this examination and return it to draft before changing its questions");
  }
}

export function assertExamMetadataEditable(status: ExamStatus) {
  if (status !== "DRAFT") {
    throw errors.conflict("Return this examination to draft before editing its metadata");
  }
}

export interface PublishableQuestion {
  status: QuestionStatus;
  deletedAt: Date | null;
}

export interface PublishableExam {
  durationMinutes: number;
  totalMarks: number;
  passMarkPercent: number | null;
  startsAt: Date | null;
  endsAt: Date | null;
}

export function assertExamPublishable(exam: PublishableExam, questions: readonly PublishableQuestion[]) {
  if (questions.length === 0) {
    throw errors.badRequest("Add at least one published question before publishing this examination");
  }
  const blocked = questions.filter((question) => question.status !== "PUBLISHED" || question.deletedAt !== null);
  if (blocked.length > 0) {
    throw errors.badRequest("Every question in a published examination must be published and not deleted");
  }
  if (exam.durationMinutes < 1) throw errors.badRequest("Examination duration must be at least one minute");
  if (exam.totalMarks < 1) throw errors.badRequest("Examination total marks must be at least one");
  if (exam.passMarkPercent !== null && (exam.passMarkPercent < 0 || exam.passMarkPercent > 100)) {
    throw errors.badRequest("Pass mark must be between 0 and 100 percent");
  }
  if (exam.startsAt && exam.endsAt && exam.startsAt.getTime() >= exam.endsAt.getTime()) {
    throw errors.badRequest("The availability window must end after it starts");
  }
}

/** Validates a complete reorder payload and returns the normalised positions. */
export function normalizeQuestionOrder(
  existingIds: readonly string[],
  items: readonly { examQuestionId: string; position: number }[],
) {
  if (items.length !== existingIds.length) {
    throw errors.badRequest("The reorder payload must include every question in the examination");
  }
  const known = new Set(existingIds);
  const seen = new Set<string>();
  const positions = new Set<number>();
  for (const item of items) {
    if (!known.has(item.examQuestionId)) {
      throw errors.badRequest("The reorder payload contains a question that is not part of this examination");
    }
    if (seen.has(item.examQuestionId)) {
      throw errors.badRequest("The reorder payload contains a duplicate question");
    }
    if (positions.has(item.position)) {
      throw errors.badRequest("The reorder payload contains duplicate positions");
    }
    seen.add(item.examQuestionId);
    positions.add(item.position);
  }
  return [...items].sort((left, right) => left.position - right.position);
}
