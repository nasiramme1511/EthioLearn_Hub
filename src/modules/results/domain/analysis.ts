import type { SourceKind } from "@/generated/prisma/client";

export interface TopicPerformance {
  topicId: string | null;
  topicName: string;
  correct: number;
  total: number;
  percentage: number;
}

export interface WeakTopic {
  topicId: string | null;
  topicName: string;
  percentage: number;
  total: number;
}

export function sourceLabel(kind: SourceKind | null | undefined, verified: boolean | null | undefined) {
  switch (kind) {
    case "OFFICIAL_PAST_EXAM":
      return verified ? "Verified official past examination source" : "Unverified past-exam claim";
    case "VERIFIED_PRACTICE":
      return verified ? "Verified practice source" : "Practice source";
    case "ORIGINAL_PRACTICE":
      return "Original practice content (unofficial)";
    case "AI_GENERATED_UNREVIEWED":
      return "AI-generated, unreviewed content (unofficial)";
    case "OTHER":
      return "Other source (verify before relying on it)";
    default:
      return "Original platform practice content";
  }
}

export function buildWeakTopics(performance: readonly TopicPerformance[], threshold = 60): WeakTopic[] {
  return performance
    .filter((item) => item.total > 0 && item.percentage < threshold)
    .sort((a, b) => a.percentage - b.percentage || b.total - a.total)
    .map(({ topicId, topicName, percentage, total }) => ({ topicId, topicName, percentage, total }));
}

export function passStatus(percentage: number, passMarkPercent: number | null): boolean | null {
  if (passMarkPercent === null) return null;
  return percentage >= passMarkPercent;
}

export function suggestedNextPractice(
  weakTopics: readonly WeakTopic[],
  courseId: string,
  examId: string,
) {
  const focus = weakTopics[0];
  return {
    examId,
    courseId,
    topicId: focus?.topicId ?? null,
    label: focus ? `Practice ${focus.topicName} (${Math.round(focus.percentage)}% correct)` : "Retake this exam",
    reason: focus
      ? "This was your lowest-scoring topic with enough questions to measure."
      : "No weak topic reached the reporting threshold; a full retake is the best next step.",
  };
}
