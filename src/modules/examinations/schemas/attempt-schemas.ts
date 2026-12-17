import { z } from "zod";

export const startAttemptSchema = z.object({
  mode: z.enum(["PRACTICE", "TIMED"]),
  topicId: z.uuid().optional(),
});

export const answerSchema = z.object({
  questionId: z.uuid(),
  selectedOptionIds: z.array(z.uuid()).max(10).default([]),
  textAnswer: z.string().max(2000).nullable().optional(),
  booleanAnswer: z.boolean().nullable().optional(),
  expectedRevision: z.number().int().min(0).optional(),
});

export const flagSchema = z.object({
  questionId: z.uuid(),
  flagged: z.boolean(),
});

export const currentQuestionSchema = z.object({
  questionId: z.uuid(),
});

export const checkAnswerSchema = z.object({
  questionId: z.uuid(),
  submitted: z.literal(true),
});
