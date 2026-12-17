import { describe, expect, it } from "vitest";
import { aggregateWeakTopics } from "@/modules/analytics/domain/dashboard";
import { buildWeakTopics, passStatus, suggestedNextPractice } from "@/modules/results/domain/analysis";

describe("student analytics and recommendations", () => {
  it("aggregates weak topics across multiple results below 60% threshold", () => {
    const weak = aggregateWeakTopics([
      {
        breakdown: {
          topics: [
            { topicId: "t1", topicName: "Algorithms", correct: 1, total: 5, percentage: 20 },
            { topicId: "t2", topicName: "Databases", correct: 4, total: 5, percentage: 80 },
          ],
        },
      },
      {
        breakdown: {
          topics: [
            { topicId: "t1", topicName: "Algorithms", correct: 1, total: 5, percentage: 20 },
          ],
        },
      },
    ]);

    expect(weak).toEqual([
      { topicId: "t1", topicName: "Algorithms", percentage: 20, total: 10 },
    ]);
  });

  it("handles empty or malformed breakdowns safely without fabricating data", () => {
    expect(aggregateWeakTopics([])).toEqual([]);
    expect(aggregateWeakTopics([{ breakdown: null }, { breakdown: "invalid" }])).toEqual([]);
  });

  it("computes passStatus and suggestedNextPractice", () => {
    expect(passStatus(65, null)).toBeNull();
    expect(passStatus(65, 60)).toBe(true);
    expect(passStatus(59.9, 60)).toBe(false);

    const weak = buildWeakTopics([
      { topicId: "t1", topicName: "OS", correct: 2, total: 5, percentage: 40 },
    ]);
    const suggestion = suggestedNextPractice(weak, "course-1", "exam-1");
    expect(suggestion.topicId).toBe("t1");
    expect(suggestion.label).toContain("OS");

    const fallback = suggestedNextPractice([], "course-1", "exam-1");
    expect(fallback.topicId).toBeNull();
    expect(fallback.label).toBe("Retake this exam");
  });
});
