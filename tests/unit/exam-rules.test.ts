import { describe, expect, it } from "vitest";
import {
  assertExamPublishable,
  assertExamStatusTransition,
  assertExamStructurallyEditable,
  canTransitionExam,
  computeExamAvailability,
  normalizeQuestionOrder,
} from "@/modules/examinations/domain/exam-rules";

const now = new Date("2026-12-15T12:00:00.000Z");

describe("examination availability and lifecycle", () => {
  it("derives availability from publication state and the window", () => {
    expect(computeExamAvailability({ status: "DRAFT", startsAt: null, endsAt: null }, now)).toBe("NOT_PUBLISHED");
    expect(computeExamAvailability({ status: "ARCHIVED", startsAt: null, endsAt: null }, now)).toBe("NOT_PUBLISHED");
    expect(computeExamAvailability({ status: "PUBLISHED", startsAt: null, endsAt: null }, now)).toBe("AVAILABLE");
    expect(
      computeExamAvailability(
        { status: "PUBLISHED", startsAt: new Date("2026-12-16T00:00:00.000Z"), endsAt: null },
        now,
      ),
    ).toBe("UPCOMING");
    expect(
      computeExamAvailability(
        { status: "PUBLISHED", startsAt: null, endsAt: new Date("2026-12-15T11:59:59.000Z") },
        now,
      ),
    ).toBe("CLOSED");
  });

  it("permits only supported status transitions", () => {
    expect(canTransitionExam("DRAFT", "PENDING_REVIEW")).toBe(true);
    expect(canTransitionExam("PENDING_REVIEW", "PUBLISHED")).toBe(true);
    expect(canTransitionExam("PUBLISHED", "DRAFT")).toBe(true);
    expect(canTransitionExam("ARCHIVED", "PUBLISHED")).toBe(false);
    expect(() => assertExamStatusTransition("ARCHIVED", "PUBLISHED")).toThrow("cannot move");
  });

  it("blocks structural edits outside draft", () => {
    expect(() => assertExamStructurallyEditable("DRAFT")).not.toThrow();
    expect(() => assertExamStructurallyEditable("PUBLISHED")).toThrow("Unpublish");
  });
});

describe("examination publishing rules", () => {
  const base = {
    durationMinutes: 45,
    totalMarks: 10,
    passMarkPercent: 50,
    startsAt: null,
    endsAt: null,
  };

  it("requires at least one question and only published questions", () => {
    expect(() => assertExamPublishable(base, [])).toThrow("at least one");
    expect(() =>
      assertExamPublishable(base, [{ status: "DRAFT", deletedAt: null }]),
    ).toThrow("published");
    expect(() =>
      assertExamPublishable(base, [{ status: "PUBLISHED", deletedAt: new Date() }]),
    ).toThrow("published");
    expect(() => assertExamPublishable(base, [{ status: "PUBLISHED", deletedAt: null }])).not.toThrow();
  });

  it("rejects invalid windows, marks, and pass marks", () => {
    expect(() => assertExamPublishable({ ...base, durationMinutes: 0 }, [{ status: "PUBLISHED", deletedAt: null }])).toThrow();
    expect(() => assertExamPublishable({ ...base, totalMarks: 0 }, [{ status: "PUBLISHED", deletedAt: null }])).toThrow();
    expect(() =>
      assertExamPublishable({ ...base, passMarkPercent: 101 }, [{ status: "PUBLISHED", deletedAt: null }]),
    ).toThrow("between 0 and 100");
    expect(() =>
      assertExamPublishable(
        { ...base, startsAt: new Date("2026-12-16T00:00:00Z"), endsAt: new Date("2026-12-15T00:00:00Z") },
        [{ status: "PUBLISHED", deletedAt: null }],
      ),
    ).toThrow("end after it starts");
  });
});

describe("question ordering", () => {
  it("rejects incomplete, duplicate, foreign, and duplicate-position payloads", () => {
    const ids = ["a", "b", "c"];
    expect(() => normalizeQuestionOrder(ids, [{ examQuestionId: "a", position: 0 }])).toThrow("every question");
    expect(() =>
      normalizeQuestionOrder(ids, [
        { examQuestionId: "a", position: 0 },
        { examQuestionId: "a", position: 1 },
        { examQuestionId: "b", position: 2 },
      ]),
    ).toThrow("duplicate question");
    expect(() =>
      normalizeQuestionOrder(ids, [
        { examQuestionId: "a", position: 0 },
        { examQuestionId: "b", position: 1 },
        { examQuestionId: "foreign", position: 2 },
      ]),
    ).toThrow("not part");
    expect(() =>
      normalizeQuestionOrder(ids, [
        { examQuestionId: "a", position: 0 },
        { examQuestionId: "b", position: 0 },
        { examQuestionId: "c", position: 2 },
      ]),
    ).toThrow("duplicate positions");
  });

  it("returns a normalised order", () => {
    const ordered = normalizeQuestionOrder(
      ["a", "b", "c"],
      [
        { examQuestionId: "c", position: 2 },
        { examQuestionId: "a", position: 0 },
        { examQuestionId: "b", position: 1 },
      ],
    );
    expect(ordered.map((item) => item.examQuestionId)).toEqual(["a", "b", "c"]);
  });
});
