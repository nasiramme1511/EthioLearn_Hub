import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  filterBrowseSubjects,
  formatMinutes,
  formatStudyHours,
  greetingName,
  initialsFromName,
  subjectAbbreviation,
  subjectSearchPlaceholder,
  subjectStatusLabel,
} from "@/modules/analytics/domain/student-dashboard";
import * as notificationRepository from "@/modules/notifications/repositories/notification-repository";
import {
  listUserNotifications,
  markAllUserNotificationsRead,
} from "@/modules/notifications/services/notification-service";

const subjects = [
  { id: "s1", name: "Computer Science", code: "CS", examCount: 2 },
  { id: "s2", name: "Software Engineering", code: "SE", examCount: 1 },
  { id: "s3", name: "Freshman Mathematics", code: "MATH101", examCount: 0 },
];

describe("student dashboard domain helpers", () => {
  it("derives a first-name greeting without inventing names", () => {
    expect(greetingName("Sample Free Student")).toBe("Sample");
    expect(greetingName("Sample Free Student", "Selam")).toBe("Selam");
    expect(greetingName(null)).toBe("Student");
    expect(greetingName("  ")).toBe("Student");
  });

  it("formats tracked study time honestly", () => {
    expect(formatStudyHours(0)).toBe("0h");
    expect(formatStudyHours(-10)).toBe("0h");
    expect(formatStudyHours(1800)).toBe("<1h");
    expect(formatStudyHours(7200)).toBe("2h");
    expect(formatStudyHours(9000)).toBe("2.5h");
    expect(formatMinutes(0)).toBe("0m");
    expect(formatMinutes(125)).toBe("2m");
  });

  it("filters browse subjects by search and published-exam availability", () => {
    expect(filterBrowseSubjects(subjects, {})).toHaveLength(3);
    expect(filterBrowseSubjects(subjects, { filter: "with-exams" }).map((s) => s.id)).toEqual([
      "s1",
      "s2",
    ]);
    expect(filterBrowseSubjects(subjects, { search: "computer" }).map((s) => s.id)).toEqual(["s1"]);
    expect(filterBrowseSubjects(subjects, { search: "math101" }).map((s) => s.id)).toEqual(["s3"]);
    expect(filterBrowseSubjects(subjects, { search: "zzz" })).toEqual([]);
  });

  it("builds readable subject abbreviations and category search hints", () => {
    expect(subjectAbbreviation({ name: "Computer Science", code: "CS" })).toBe("CS");
    expect(subjectAbbreviation({ name: "Computer Science", code: "COMP-SCI" })).toBe("CS");
    expect(subjectAbbreviation({ name: "Mathematics", code: "MATH101" })).toBe("MA");
    expect(subjectSearchPlaceholder("EXIT")).toContain("Computer Science");
    expect(subjectSearchPlaceholder("FRESHMAN")).toContain("Mathematics");
    expect(subjectStatusLabel(1)).toBe("Published exams available");
    expect(subjectStatusLabel(0)).toBe("Exams in preparation");
  });

  it("derives avatar initials from names or email fallback", () => {
    expect(initialsFromName("Sample Free Student")).toBe("SF");
    expect(initialsFromName("Selam")).toBe("SE");
    expect(initialsFromName(null, "student@ethiolearn.local")).toBe("ST");
  });
});

describe("student notification service", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it("returns only the user-scoped notification feed with serialized timestamps", async () => {
    const spy = vi.spyOn(notificationRepository, "listNotificationsForUser").mockResolvedValue({
      items: [
        {
          id: "n1",
          type: "EXAM_REMINDER",
          title: "Upcoming exam",
          body: "Your timed attempt starts soon",
          isRead: false,
          createdAt: new Date("2026-12-15T10:00:00.000Z"),
        },
      ],
      unreadCount: 1,
    });

    const feed = await listUserNotifications("user-1");
    expect(spy).toHaveBeenCalledWith("user-1", 10);
    expect(feed).toEqual({
      items: [
        {
          id: "n1",
          type: "EXAM_REMINDER",
          title: "Upcoming exam",
          body: "Your timed attempt starts soon",
          isRead: false,
          createdAt: "2026-12-15T10:00:00.000Z",
        },
      ],
      unreadCount: 1,
    });
  });

  it("marks notifications read for the given user only", async () => {
    const spy = vi
      .spyOn(notificationRepository, "markAllNotificationsRead")
      .mockResolvedValue({ count: 2 } as never);
    await expect(markAllUserNotificationsRead("user-1")).resolves.toEqual({ updated: 2 });
    expect(spy).toHaveBeenCalledWith("user-1");
  });
});
