import { describe, expect, it } from "vitest";
import {
  assertQuestionContentEditable,
  assertQuestionPublishable,
  assertQuestionStatusTransition,
  canTransitionQuestion,
  normalizeQuestionText,
  questionFingerprint,
  validateQuestionAnswer,
} from "@/modules/questions/domain/question-rules";
import { assertNoAnswers, toStudentQuestionPreview } from "@/modules/questions/domain/projection";

describe("question answer validation", () => {
  it("requires exactly one correct option for single choice", () => {
    expect(() =>
      validateQuestionAnswer({
        type: "SINGLE_CHOICE",
        options: [
          { text: "A", isCorrect: true },
          { text: "B", isCorrect: true },
        ],
      }),
    ).toThrow("exactly one");
    expect(() =>
      validateQuestionAnswer({
        type: "SINGLE_CHOICE",
        options: [
          { text: "A", isCorrect: true },
          { text: "B", isCorrect: false },
        ],
      }),
    ).not.toThrow();
  });

  it("requires at least one correct option for multiple select", () => {
    expect(() =>
      validateQuestionAnswer({
        type: "MULTIPLE_CHOICE",
        options: [
          { text: "A", isCorrect: false },
          { text: "B", isCorrect: false },
        ],
      }),
    ).toThrow("at least one");
  });

  it("validates boolean and text answers", () => {
    expect(() => validateQuestionAnswer({ type: "TRUE_FALSE", options: [], correctBoolean: true })).not.toThrow();
    expect(() => validateQuestionAnswer({ type: "TRUE_FALSE", options: [] })).toThrow("boolean");
    expect(() => validateQuestionAnswer({ type: "SHORT_ANSWER", options: [], correctText: "  " })).toThrow("text");
    expect(() =>
      validateQuestionAnswer({ type: "SHORT_ANSWER", options: [], correctText: "Krebs cycle" }),
    ).not.toThrow();
  });

  it("rejects duplicate options", () => {
    expect(() =>
      validateQuestionAnswer({
        type: "MULTIPLE_CHOICE",
        options: [
          { text: "Alpha", isCorrect: true },
          { text: " alpha ", isCorrect: false },
        ],
      }),
    ).toThrow("unique");
  });
});

describe("question workflow", () => {
  it("permits review and publication transitions", () => {
    expect(canTransitionQuestion("DRAFT", "PENDING_REVIEW")).toBe(true);
    expect(canTransitionQuestion("PENDING_REVIEW", "APPROVED")).toBe(true);
    expect(canTransitionQuestion("APPROVED", "PUBLISHED")).toBe(true);
    expect(canTransitionQuestion("ARCHIVED", "PUBLISHED")).toBe(false);
    expect(() => assertQuestionStatusTransition("ARCHIVED", "PUBLISHED")).toThrow("cannot move");
  });

  it("only publishes approved, valid questions", () => {
    expect(() =>
      assertQuestionPublishable({
        status: "DRAFT",
        type: "SINGLE_CHOICE",
        options: [
          { text: "A", isCorrect: true },
          { text: "B", isCorrect: false },
        ],
        correctText: null,
        correctBoolean: null,
      }),
    ).toThrow("approved");
    expect(() =>
      assertQuestionPublishable({
        status: "APPROVED",
        type: "SINGLE_CHOICE",
        options: [
          { text: "A", isCorrect: true },
          { text: "B", isCorrect: false },
        ],
        correctText: null,
        correctBoolean: null,
      }),
    ).not.toThrow();
  });

  it("freezes published questions used by published examinations", () => {
    expect(() => assertQuestionContentEditable("PUBLISHED", 1)).toThrow("published examination");
    expect(() => assertQuestionContentEditable("PUBLISHED", 0)).not.toThrow();
    expect(() => assertQuestionContentEditable("PENDING_REVIEW", 0)).toThrow("draft");
  });
});

describe("question fingerprints and student projection", () => {
  it("normalises text and scopes fingerprints by tenant and course", () => {
    expect(normalizeQuestionText("  What   IS  HTTP? ")).toBe("what is http?");
    expect(questionFingerprint("u1", "cs101", "What is HTTP?")).toBe(
      questionFingerprint("u1", "CS101", "  what is http? "),
    );
    expect(questionFingerprint("u1", "cs101", "What is HTTP?")).not.toBe(
      questionFingerprint("u2", "cs101", "What is HTTP?"),
    );
  });

  it("never returns correctness, explanations, or canonical text answers", () => {
    const preview = toStudentQuestionPreview({
      id: "q1",
      text: "Which protocol secures the web?",
      type: "SINGLE_CHOICE",
      difficulty: "EASY",
      points: 2,
      course: { id: "c1", code: "CS101", title: "Intro" },
      topic: null,
      university: { id: "u1", name: "AAU", shortName: "AAU" },
      options: [
        { id: "o2", text: "HTTPS", position: 1 },
        { id: "o1", text: "HTTP", position: 0 },
      ],
      exams: [],
    });
    expect(preview.options.map((option) => option.id)).toEqual(["o1", "o2"]);
    expect(JSON.stringify(preview)).not.toContain("isCorrect");
    expect(() => assertNoAnswers(preview)).not.toThrow();
    expect(() => assertNoAnswers({ ...preview, correctText: "HTTPS" })).toThrow("answer metadata");
    expect(() => assertNoAnswers({ ...preview, options: [{ id: "1", text: "x", isCorrect: true }] })).toThrow(
      "answer metadata",
    );
  });
});
