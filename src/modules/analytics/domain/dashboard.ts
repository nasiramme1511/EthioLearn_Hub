import type { ExamMode } from "@/generated/prisma/client";
import { buildWeakTopics, type WeakTopic } from "@/modules/results/domain/analysis";

export interface ActiveAttemptSummary {
  id: string;
  examId: string;
  examTitle: string;
  courseCode: string;
  mode: ExamMode;
  deadlineAt: string | null;
  startedAt: string;
  answeredCount: number;
  questionCount: number;
  href: string;
}

export interface ScorePoint {
  date: string;
  percentage: number;
  examsCompleted: number;
  questionsAnswered: number;
}

export interface RecentActivityItem {
  id: string;
  type: string;
  entityType: string | null;
  entityId: string | null;
  occurredAt: string;
}

export interface BookmarkSummary {
  id: string;
  targetType: "QUESTION" | "MATERIAL" | "EXAM";
  title: string;
  subtitle: string | null;
  href: string;
  createdAt: string;
}

export interface LearningProgressItem {
  id: string;
  title: string;
  subtitle: string | null;
  progressPercent: number;
  completed: boolean;
  updatedAt: string;
}

export interface DashboardSnapshot {
  name: string | null;
  planName: string;
  isPremium: boolean;
  totals: {
    attempts: number;
    completed: number;
    averageScore: number | null;
    questionsAnswered: number;
    totalTimeSpentSeconds: number;
  };
  practiceRemaining: number | null;
  activeAttempts: ActiveAttemptSummary[];
  recentResults: Array<{
    id: string;
    examTitle: string;
    courseCode: string;
    mode: ExamMode;
    percentage: number;
    obtainedMarks: number;
    totalMarks: number;
    passed: boolean | null;
    timeSpentSeconds: number;
    createdAt: string;
  }>;
  recentActivities: RecentActivityItem[];
  bookmarks: BookmarkSummary[];
  learningProgress: LearningProgressItem[];
  scoreTrend: ScorePoint[];
  weakTopics: WeakTopic[];
}

interface BreakdownRecord {
  breakdown: unknown;
}

function readTopics(value: unknown) {
  if (!value || typeof value !== "object" || Array.isArray(value)) return [];
  const topics = (value as Record<string, unknown>).topics;
  if (!Array.isArray(topics)) return [];
  return topics.flatMap((topic) => {
    if (!topic || typeof topic !== "object") return [];
    const item = topic as Record<string, unknown>;
    const total = Number(item.total);
    const percentage = Number(item.percentage);
    if (!Number.isFinite(total) || !Number.isFinite(percentage) || total <= 0) return [];
    return [{
      topicId: typeof item.topicId === "string" ? item.topicId : null,
      topicName: typeof item.topicName === "string" ? item.topicName : "General",
      correct: Number(item.correct) || 0,
      total,
      percentage,
    }];
  });
}

export function aggregateWeakTopics(results: readonly BreakdownRecord[]): WeakTopic[] {
  const totals = new Map<string, { topicId: string | null; topicName: string; correct: number; total: number }>();
  for (const result of results) {
    for (const topic of readTopics(result.breakdown)) {
      const key = topic.topicId ?? topic.topicName;
      const current = totals.get(key) ?? { topicId: topic.topicId, topicName: topic.topicName, correct: 0, total: 0 };
      current.correct += topic.correct;
      current.total += topic.total;
      totals.set(key, current);
    }
  }
  const performance = Array.from(totals.values()).map((topic) => ({
    ...topic,
    percentage: topic.total === 0 ? 0 : Math.round((topic.correct / topic.total) * 100),
  }));
  return buildWeakTopics(performance);
}
