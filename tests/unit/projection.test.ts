import { describe, expect, it } from "vitest";
import { assertNoAnswers, toStudentQuestion } from "@/modules/questions/domain/projection";

describe("question projection", () => {
  it("strips isCorrect and deterministically shuffles options by seed", () => {
    const source = {
      id: "q-1",
      text: "What is 2 + 2?",
      type: "SINGLE_CHOICE" as const,
      points: 1,
      options: [
        { id: "a", text: "3", position: 0, isCorrect: false },
        { id: "b", text: "4", position: 1, isCorrect: true },
        { id: "c", text: "5", position: 2, isCorrect: false },
      ],
    };

    const projected1 = toStudentQuestion(source, 42);
    const projected2 = toStudentQuestion(source, 42);

    expect(projected1).toEqual(projected2);
    expect(projected1.options).toHaveLength(3);
    for (const option of projected1.options) {
      expect("isCorrect" in option).toBe(false);
    }
    expect(() => assertNoAnswers(projected1)).not.toThrow();
  });

  it("throws when payload contains isCorrect or explanations", () => {
    expect(() => assertNoAnswers({ options: [{ id: "1", isCorrect: true }] })).toThrow(
      "Student payload contains answer metadata",
    );
    expect(() => assertNoAnswers({ questions: [{ explanations: ["secret"] }] })).toThrow(
      "Student payload contains answer metadata",
    );
  });
});
