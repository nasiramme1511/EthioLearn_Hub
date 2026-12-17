import { beforeEach, describe, expect, it, vi } from "vitest";
import * as attemptRepo from "@/modules/examinations/repositories/attempt-repository";
import * as resultService from "@/modules/results/services/result-service";
import * as dashboardRepo from "@/modules/analytics/repositories/dashboard-repository";
import * as dashboardService from "@/modules/analytics/services/dashboard-service";
import * as entitlementService from "@/modules/subscriptions/services/entitlement-service";
import * as catalogService from "@/modules/academic/services/catalog-service";

describe("results ownership and student dashboard analytics", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it("enforces student ownership in getResult (prevents cross-student IDOR)", async () => {
    const findSpy = vi.spyOn(attemptRepo, "findResult").mockResolvedValue(null);

    await expect(resultService.getResult("student-a", "result-owned-by-b")).rejects.toMatchObject({
      status: 404,
    });
    expect(findSpy).toHaveBeenCalledWith("result-owned-by-b", "student-a");
  });

  it("gates advanced analytics for Free plan while returning real activity, bookmarks, and progress", async () => {
    vi.spyOn(dashboardRepo, "getActiveAttempts").mockResolvedValue([]);
    vi.spyOn(dashboardRepo, "getDashboardStats").mockResolvedValue({
      attempts: 2,
      completed: 1,
      averageScore: 75,
      questionsAnswered: 10,
      totalTimeSpentSeconds: 300,
    });
    vi.spyOn(dashboardRepo, "getRecentResults").mockResolvedValue([]);
    vi.spyOn(dashboardRepo, "getBreakdownResults").mockResolvedValue([
      {
        breakdown: {
          topics: [{ topicId: "t1", topicName: "Networks", correct: 1, total: 5, percentage: 20 }],
        },
      },
    ]);
    vi.spyOn(dashboardRepo, "getRecentActivities").mockResolvedValue([
      { id: "a1", type: "EXAM_COMPLETED", entityType: "ExamResult", entityId: "r1", occurredAt: "2026-12-15T10:00:00.000Z" },
    ]);
    vi.spyOn(dashboardRepo, "getBookmarks").mockResolvedValue([
      { id: "b1", targetType: "EXAM", title: "Exit Exam", subtitle: "CS101", href: "/exams/e1", createdAt: "2026-12-15T10:00:00.000Z" },
    ]);
    vi.spyOn(dashboardRepo, "getLearningProgress").mockResolvedValue([
      { id: "p1", title: "Algorithms", subtitle: "CS101 — Intro", progressPercent: 60, completed: false, updatedAt: "2026-12-15T10:00:00.000Z" },
    ]);
    const trendSpy = vi.spyOn(dashboardRepo, "getScoreTrend").mockResolvedValue([]);
    vi.spyOn(entitlementService, "getEntitlements").mockResolvedValue({
      planKey: "FREE",
      planName: "Free",
      isPremium: false,
      features: {
        "analytics.advanced": { key: "analytics.advanced", enabled: false, limit: 0, period: null },
        "practice.questionsPerDay": { key: "practice.questionsPerDay", enabled: true, limit: 20, period: "DAILY" },
      },
      used: { "practice.questionsPerDay": 5 },
    });
    vi.spyOn(catalogService, "searchExams").mockResolvedValue({
      items: [],
      total: 0,
      page: 1,
      limit: 3,
      totalPages: 1,
      filters: {} as never,
    });

    const snapshot = await dashboardService.getDashboardData("student-1", "Abebe");
    expect(snapshot.practiceRemaining).toBe(15);
    expect(snapshot.scoreTrend).toEqual([]);
    expect(snapshot.weakTopics).toEqual([]);
    expect(trendSpy).not.toHaveBeenCalled();
    expect(snapshot.recentActivities).toHaveLength(1);
    expect(snapshot.bookmarks).toHaveLength(1);
    expect(snapshot.learningProgress).toHaveLength(1);
  });
});
