import { describe, expect, it } from "vitest";
import { hasSubmittedAnswer, validateAttemptAnswer } from "@/modules/examinations/domain/answer-rules";

describe("attempt answer validation rules", () => {
  it("validates single-choice and multiple-choice option membership", () => {
    const single = { id: "q1", type: "SINGLE_CHOICE" as const, options: [{ id: "o1" }, { id: "o2" }] };
    expect(validateAttemptAnswer(single, { selectedOptionIds: ["o1"] })).toEqual({
      selectedOptionIds: ["o1"],
      textAnswer: null,
      booleanAnswer: null,
    });
    expect(() => validateAttemptAnswer(single, { selectedOptionIds: ["o1", "o2"] })).toThrow("one option");
    expect(() => validateAttemptAnswer(single, { selectedOptionIds: ["foreign"] })).toThrow("does not belong");
    expect(() => validateAttemptAnswer(single, { selectedOptionIds: ["o1"], textAnswer: "hi" })).toThrow("only accepts option");
  });

  it("validates true/false and short-answer shapes", () => {
    const tf = { id: "q2", type: "TRUE_FALSE" as const, options: [] };
    expect(validateAttemptAnswer(tf, { selectedOptionIds: [], booleanAnswer: true })).toEqual({
      selectedOptionIds: [],
      textAnswer: null,
      booleanAnswer: true,
    });
    expect(() => validateAttemptAnswer(tf, { selectedOptionIds: ["o1"] })).toThrow("does not belong");
    expect(() => validateAttemptAnswer(tf, { selectedOptionIds: [], textAnswer: "yes" })).toThrow("do not accept text");

    const sa = { id: "q3", type: "SHORT_ANSWER" as const, options: [] };
    expect(validateAttemptAnswer(sa, { selectedOptionIds: [], textAnswer: "  Addis Ababa  " })).toEqual({
      selectedOptionIds: [],
      textAnswer: "Addis Ababa",
      booleanAnswer: null,
    });
    expect(hasSubmittedAnswer({ selectedOptionIds: [], textAnswer: "   " })).toBe(false);
    expect(hasSubmittedAnswer({ selectedOptionIds: [], booleanAnswer: false })).toBe(true);
  });
});
