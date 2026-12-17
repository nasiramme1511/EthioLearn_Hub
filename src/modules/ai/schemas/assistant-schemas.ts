import { z } from "zod";

export const assistantRequestSchema = z.object({
  action: z.enum([
    "EXPLAIN",
    "STEP_BY_STEP",
    "RECOMMEND",
    "PRACTICE",
    "SUMMARIZE",
  ]),
  prompt: z.string().trim().min(3).max(12_000),
  conversationId: z.uuid().optional(),
});
