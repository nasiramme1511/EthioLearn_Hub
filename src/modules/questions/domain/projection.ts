import type { QuestionType } from "@/generated/prisma/client";
import { seededShuffle } from "./random";

export interface StudentOption {
  id: string;
  text: string;
  position: number;
}

export interface StudentQuestion {
  id: string;
  text: string;
  type: QuestionType;
  points: number;
  options: StudentOption[];
}

export interface StudentQuestionPreview {
  id: string;
  text: string;
  type: QuestionType;
  difficulty: string;
  points: number;
  course: { id: string; code: string; title: string };
  topic: { id: string; name: string } | null;
  university: { id: string; name: string; shortName: string | null };
  options: StudentOption[];
  exams: Array<{ id: string; title: string }>;
}

export interface SourceQuestion {
  id: string;
  text: string;
  type: QuestionType;
  points: number;
  options: Array<{ id: string; text: string; position: number; isCorrect: boolean }>;
}

export function toStudentQuestion(question: SourceQuestion, seed: number): StudentQuestion {
  const shuffled = seededShuffle(question.options, seed);
  return {
    id: question.id,
    text: question.text,
    type: question.type,
    points: question.points,
    options: shuffled.map((option, index) => ({
      id: option.id,
      text: option.text,
      position: index,
    })),
  };
}

/**
 * Projects a question-bank row for students. It intentionally returns only the
 * public option shape and never correctness, explanations, correct text or
 * correct boolean values.
 */
export function toStudentQuestionPreview(input: {
  id: string;
  text: string;
  type: QuestionType;
  difficulty: string;
  points: number;
  course: { id: string; code: string; title: string };
  topic: { id: string; name: string } | null;
  university: { id: string; name: string; shortName: string | null };
  options: Array<{ id: string; text: string; position: number }>;
  exams: Array<{ id: string; title: string }>;
}): StudentQuestionPreview {
  return {
    id: input.id,
    text: input.text,
    type: input.type,
    difficulty: input.difficulty,
    points: input.points,
    course: input.course,
    topic: input.topic,
    university: input.university,
    options: input.options
      .map((option) => ({ id: option.id, text: option.text, position: option.position }))
      .sort((left, right) => left.position - right.position),
    exams: input.exams,
  };
}

/** Defensive projection: strips correctness and explanations before any student payload. */
export function assertNoAnswers(payload: unknown) {
  const serialized = JSON.stringify(payload);
  if (
    /"isCorrect"\s*:/.test(serialized) ||
    /"explanations"\s*:/.test(serialized) ||
    /"correctText"\s*:/.test(serialized) ||
    /"correctBoolean"\s*:/.test(serialized)
  ) {
    throw new Error("Student payload contains answer metadata");
  }
  return payload;
}
