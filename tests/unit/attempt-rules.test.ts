import { describe, expect, it } from "vitest";
import {
  buildPresentation,
  computeDeadline,
  formatRemaining,
  isExpired,
  timeSpentSeconds,
} from "@/modules/examinations/domain/attempt-rules";

describe("attempt rules", () => {
  it("builds deterministic presentation order", () => {
    const questions = [
      { id: "q1", options: [{ id: "o1" }, { id: "o2" }] },
      { id: "q2", options: [{ id: "o3" }, { id: "o4" }] },
    ];

    const p1 = buildPresentation(questions, 99);
    const p2 = buildPresentation(questions, 99);

    expect(p1).toEqual(p2);
    expect(p1.questionOrder).toHaveLength(2);
    expect(Object.keys(p1.optionOrder)).toEqual(["q1", "q2"]);
  });

  it("computes deadline and expiration", () => {
    const startedAt = new Date("2026-12-15T10:00:00Z");
    const deadline = computeDeadline(startedAt, 45);
    expect(deadline.toISOString()).toBe("2026-12-15T10:45:00.000Z");

    expect(isExpired(null, startedAt)).toBe(false);
    expect(isExpired(deadline, new Date("2026-12-15T10:44:59Z"))).toBe(false);
    expect(isExpired(deadline, new Date("2026-12-15T10:45:00Z"))).toBe(true);
  });

  it("calculates timeSpentSeconds and formats remaining time", () => {
    const start = new Date("2026-12-15T10:00:00Z");
    const end = new Date("2026-12-15T10:02:05Z");
    expect(timeSpentSeconds(start, end)).toBe(125);
    expect(timeSpentSeconds(end, start)).toBe(0);

    const deadline = new Date("2026-12-15T11:05:09Z");
    expect(formatRemaining(deadline, start)).toBe("01:05:09");
    expect(formatRemaining(start, deadline)).toBe("00:00:00");
  });
});
