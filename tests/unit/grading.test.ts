import { describe, expect, it } from "vitest";
import { gradeAnswer } from "@/modules/questions/domain/grading";

describe("gradeAnswer", () => {
  it("grades SINGLE_CHOICE correctly", () => {
    const question = {
      id: "q1",
      type: "SINGLE_CHOICE" as const,
      points: 2,
      options: [
        { id: "o1", isCorrect: false },
        { id: "o2", isCorrect: true },
      ],
    };

    expect(gradeAnswer(question, { selectedOptionIds: ["o2"] })).toEqual({
      correct: true,
      earnedPoints: 2,
      isCorrectOptionIds: ["o2"],
    });
    expect(gradeAnswer(question, { selectedOptionIds: ["o1"] })).toEqual({
      correct: false,
      earnedPoints: 0,
      isCorrectOptionIds: ["o2"],
    });
    expect(gradeAnswer(question, { selectedOptionIds: ["o1", "o2"] }).correct).toBe(false);
  });

  it("grades MULTIPLE_CHOICE requiring exact set match", () => {
    const question = {
      id: "q2",
      type: "MULTIPLE_CHOICE" as const,
      points: 3,
      options: [
        { id: "o1", isCorrect: true },
        { id: "o2", isCorrect: false },
        { id: "o3", isCorrect: true },
      ],
    };

    expect(gradeAnswer(question, { selectedOptionIds: ["o3", "o1"] }).correct).toBe(true);
    expect(gradeAnswer(question, { selectedOptionIds: ["o1"] }).correct).toBe(false);
    expect(gradeAnswer(question, { selectedOptionIds: ["o1", "o2", "o3"] }).correct).toBe(false);
    expect(gradeAnswer(question, { selectedOptionIds: [] }).correct).toBe(false);
  });

  it("grades TRUE_FALSE", () => {
    const question = {
      id: "q3",
      type: "TRUE_FALSE" as const,
      points: 1,
      options: [],
      correctBoolean: false,
    };

    expect(gradeAnswer(question, { selectedOptionIds: [], booleanAnswer: false }).correct).toBe(true);
    expect(gradeAnswer(question, { selectedOptionIds: [], booleanAnswer: true }).correct).toBe(false);
    expect(gradeAnswer(question, { selectedOptionIds: [], booleanAnswer: null }).correct).toBe(false);
  });

  it("grades SHORT_ANSWER with whitespace and case normalization", () => {
    const question = {
      id: "q4",
      type: "SHORT_ANSWER" as const,
      points: 2,
      options: [],
      correctText: "Addis   Ababa",
    };

    expect(gradeAnswer(question, { selectedOptionIds: [], textAnswer: "  addis ababa " }).correct).toBe(true);
    expect(gradeAnswer(question, { selectedOptionIds: [], textAnswer: "Adama" }).correct).toBe(false);
    expect(gradeAnswer(question, { selectedOptionIds: [], textAnswer: "" }).correct).toBe(false);
  });
});
