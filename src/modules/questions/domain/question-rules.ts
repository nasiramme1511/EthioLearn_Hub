import type { QuestionStatus, QuestionType } from "@/generated/prisma/client";
import { errors } from "@/lib/validation/errors";

export interface AnswerOptionInput {
  text: string;
  isCorrect: boolean;
  explanation?: string | null;
}

export interface QuestionAnswerInput {
  type: QuestionType;
  options: readonly AnswerOptionInput[];
  correctText?: string | null;
  correctBoolean?: boolean | null;
}

export function normalizeQuestionText(text: string) {
  return text.trim().replace(/\s+/g, " ").toLocaleLowerCase();
}

/**
 * Fingerprints are unique per tenant + course + normalised prompt. The tenant
 * prefix prevents identical prompts in two universities from colliding.
 */
export function questionFingerprint(universityId: string, courseCode: string, text: string) {
  return `${universityId}|${courseCode.toUpperCase()}|${normalizeQuestionText(text)}`;
}

export function validateQuestionAnswer(input: QuestionAnswerInput) {
  const options = input.options ?? [];
  const correct = options.filter((option) => option.isCorrect);

  if (input.type === "SINGLE_CHOICE") {
    if (options.length < 2) throw errors.badRequest("Single-choice questions need at least two options");
    if (correct.length !== 1) throw errors.badRequest("Single-choice questions need exactly one correct option");
    if (input.correctText || (input.correctBoolean !== null && input.correctBoolean !== undefined)) {
      throw errors.badRequest("Single-choice questions use option-based answers only");
    }
  } else if (input.type === "MULTIPLE_CHOICE") {
    if (options.length < 2) throw errors.badRequest("Multiple-select questions need at least two options");
    if (correct.length < 1) throw errors.badRequest("Multiple-select questions need at least one correct option");
    if (input.correctText || (input.correctBoolean !== null && input.correctBoolean !== undefined)) {
      throw errors.badRequest("Multiple-select questions use option-based answers only");
    }
  } else if (input.type === "TRUE_FALSE") {
    if (options.length > 0) throw errors.badRequest("True/false questions do not use answer options");
    if (typeof input.correctBoolean !== "boolean") {
      throw errors.badRequest("True/false questions need a correct boolean answer");
    }
    if (input.correctText) throw errors.badRequest("True/false questions do not use text answers");
  } else if (input.type === "SHORT_ANSWER") {
    if (options.length > 0) throw errors.badRequest("Short-answer questions do not use answer options");
    if (!input.correctText?.trim()) throw errors.badRequest("Short-answer questions need a correct text answer");
    if (input.correctBoolean !== null && input.correctBoolean !== undefined) {
      throw errors.badRequest("Short-answer questions do not use boolean answers");
    }
  } else {
    throw errors.badRequest("Unsupported question type");
  }

  const seenPositions = new Set<string>();
  for (const option of options) {
    const key = normalizeQuestionText(option.text);
    if (!key) throw errors.badRequest("Answer options cannot be empty");
    if (seenPositions.has(key)) throw errors.badRequest("Answer options must be unique");
    seenPositions.add(key);
  }

  return {
    options: options.map((option, index) => ({
      text: option.text.trim(),
      isCorrect: option.isCorrect,
      explanation: option.explanation?.trim() || null,
      position: index,
    })),
    correctText: input.type === "SHORT_ANSWER" ? input.correctText!.trim() : null,
    correctBoolean: input.type === "TRUE_FALSE" ? input.correctBoolean! : null,
  };
}

const questionTransitions: Record<QuestionStatus, readonly QuestionStatus[]> = {
  DRAFT: ["PENDING_REVIEW", "APPROVED", "PUBLISHED", "ARCHIVED"],
  PENDING_REVIEW: ["DRAFT", "APPROVED", "REJECTED", "ARCHIVED"],
  APPROVED: ["PUBLISHED", "DRAFT", "ARCHIVED"],
  PUBLISHED: ["DRAFT", "ARCHIVED"],
  REJECTED: ["DRAFT", "ARCHIVED"],
  ARCHIVED: ["DRAFT"],
};

export function canTransitionQuestion(from: QuestionStatus, to: QuestionStatus) {
  return questionTransitions[from].includes(to);
}

export function assertQuestionStatusTransition(from: QuestionStatus, to: QuestionStatus) {
  if (from === to) return;
  if (!canTransitionQuestion(from, to)) {
    throw errors.badRequest(`A question in ${from} status cannot move to ${to}`);
  }
}

/**
 * Published questions attached to published examinations are immutable. Any
 * content edit would otherwise silently change what a reusable exam presents.
 * Detached published questions can be edited and are reset to draft so they go
 * through review again.
 */
export function assertQuestionContentEditable(status: QuestionStatus, publishedExamCount: number) {
  if (status === "PUBLISHED" && publishedExamCount > 0) {
    throw errors.conflict(
      "This question is used by a published examination. Unpublish the examination or create a new question version before editing.",
    );
  }
  if (status === "PENDING_REVIEW") {
    throw errors.conflict("Return this question to draft before editing it");
  }
}

export function assertQuestionPublishable(question: {
  status: QuestionStatus;
  type: QuestionType;
  options: readonly AnswerOptionInput[];
  correctText: string | null;
  correctBoolean: boolean | null;
}) {
  if (question.status !== "APPROVED") {
    throw errors.conflict("Only approved questions can be published");
  }
  validateQuestionAnswer({
    type: question.type,
    options: question.options,
    correctText: question.correctText,
    correctBoolean: question.correctBoolean,
  });
}
