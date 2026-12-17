import type { QuestionType } from "@/generated/prisma/client";

export interface AnswerableQuestion {
  id: string;
  type: QuestionType;
  options: ReadonlyArray<{ id: string }>;
}

export interface RawAnswerInput {
  selectedOptionIds: readonly string[];
  textAnswer?: string | null;
  booleanAnswer?: boolean | null;
}

export interface NormalizedAnswer {
  selectedOptionIds: string[];
  textAnswer: string | null;
  booleanAnswer: boolean | null;
}

export function hasSubmittedAnswer(answer: RawAnswerInput) {
  return answer.selectedOptionIds.length > 0 || Boolean(answer.textAnswer?.trim()) || answer.booleanAnswer !== null && answer.booleanAnswer !== undefined;
}

/**
 * Validates and normalises a student answer against the question snapshot the
 * candidate is actually looking at. This prevents option IDs from another
 * question, mixed answer shapes, and oversized text from being persisted.
 */
export function validateAttemptAnswer(question: AnswerableQuestion, input: RawAnswerInput): NormalizedAnswer {
  const optionIds = new Set(question.options.map((option) => option.id));
  const selected = [...new Set(input.selectedOptionIds)];
  if (selected.some((id) => !optionIds.has(id))) {
    throw new Error("The selected option does not belong to this question");
  }
  const text = input.textAnswer?.trim() ? input.textAnswer.trim() : null;
  if (text && text.length > 2000) throw new Error("Text answers must be 2000 characters or fewer");
  const boolean = input.booleanAnswer ?? null;

  if (question.type === "SINGLE_CHOICE" || question.type === "MULTIPLE_CHOICE") {
    if (question.type === "SINGLE_CHOICE" && selected.length > 1) {
      throw new Error("Single-choice questions accept one option");
    }
    if (text !== null || boolean !== null) throw new Error("This question only accepts option selections");
    return { selectedOptionIds: selected, textAnswer: null, booleanAnswer: null };
  }

  if (question.type === "TRUE_FALSE") {
    if (selected.length > 0) throw new Error("True/false questions do not accept option selections");
    if (text !== null) throw new Error("True/false questions do not accept text answers");
    return { selectedOptionIds: [], textAnswer: null, booleanAnswer: boolean };
  }

  if (selected.length > 0) throw new Error("Written questions do not accept option selections");
  if (boolean !== null) throw new Error("Written questions do not accept a true/false answer");
  return { selectedOptionIds: [], textAnswer: text, booleanAnswer: null };
}
