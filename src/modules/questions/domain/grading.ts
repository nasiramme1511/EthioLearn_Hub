import type { QuestionType } from "@/generated/prisma/client";

export interface GradingQuestion {
  id: string;
  type: QuestionType;
  points: number;
  options: Array<{ id: string; isCorrect: boolean }>;
  correctText?: string | null;
  correctBoolean?: boolean | null;
}

export interface SubmittedAnswer {
  selectedOptionIds: readonly string[];
  textAnswer?: string | null;
  booleanAnswer?: boolean | null;
}

export interface GradeResult {
  correct: boolean;
  earnedPoints: number;
  isCorrectOptionIds: string[];
}

function normalize(text: string) {
  return text.trim().replace(/\s+/g, " ").toLocaleLowerCase();
}

export function gradeAnswer(question: GradingQuestion, answer: SubmittedAnswer): GradeResult {
  const correctIds = question.options.filter((option) => option.isCorrect).map((option) => option.id);
  let correct = false;

  if (question.type === "SINGLE_CHOICE") {
    correct =
      answer.selectedOptionIds.length === 1 && correctIds.length === 1 && answer.selectedOptionIds[0] === correctIds[0];
  } else if (question.type === "MULTIPLE_CHOICE") {
    const selected = [...new Set(answer.selectedOptionIds)].sort();
    const expected = [...correctIds].sort();
    correct = selected.length > 0 && selected.length === expected.length && selected.every((id, index) => id === expected[index]);
  } else if (question.type === "TRUE_FALSE") {
    correct = question.correctBoolean !== null && question.correctBoolean !== undefined && answer.booleanAnswer === question.correctBoolean;
  } else if (question.type === "SHORT_ANSWER") {
    correct =
      Boolean(question.correctText) &&
      Boolean(answer.textAnswer) &&
      normalize(answer.textAnswer!) === normalize(question.correctText!);
  }

  return {
    correct,
    earnedPoints: correct ? question.points : 0,
    isCorrectOptionIds: correctIds,
  };
}
