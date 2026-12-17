import type { SubscriptionStatus, UsagePeriod } from "@/generated/prisma/client";

export interface SubscriptionState {
  status: SubscriptionStatus;
  startsAt: Date;
  endsAt: Date | null;
}

export interface PlanFeatureState {
  featureKey: string;
  limitValue: number | null;
  period: UsagePeriod | null;
  isEnabled: boolean;
}

export interface ResolvedFeature {
  key: string;
  enabled: boolean;
  limit: number | null;
  period: UsagePeriod | null;
}

export const FEATURE_KEYS = {
  practicePerDay: "practice.questionsPerDay",
  fullArchive: "exams.archive",
  advancedAnalytics: "analytics.advanced",
  aiMessagesPerDay: "ai.messagesPerDay",
  premiumMaterials: "materials.premium",
  detailedExplanations: "explanations.detailed",
  adsEnabled: "ads.enabled",
} as const;

export function isSubscriptionActive(subscription: SubscriptionState | null, now = new Date()) {
  if (!subscription) return false;
  if (subscription.status !== "ACTIVE" && subscription.status !== "TRIALING") return false;
  if (subscription.startsAt > now) return false;
  if (subscription.endsAt && subscription.endsAt <= now) return false;
  return true;
}

export function resolveFeature(
  features: readonly PlanFeatureState[],
  key: string,
  fallbackEnabled = false,
): ResolvedFeature {
  const feature = features.find((item) => item.featureKey === key);
  if (!feature) return { key, enabled: fallbackEnabled, limit: null, period: null };
  return {
    key,
    enabled: feature.isEnabled && (feature.limitValue === null || feature.limitValue > 0),
    limit: feature.limitValue,
    period: feature.period,
  };
}

export function usagePeriodKey(period: UsagePeriod, now = new Date()) {
  if (period === "DAILY") return now.toISOString().slice(0, 10);
  return now.toISOString().slice(0, 7);
}

export function canConsume(feature: ResolvedFeature, used: number) {
  if (!feature.enabled) return false;
  if (feature.limit === null) return true;
  if (feature.limit <= 0) return false;
  return used < feature.limit;
}

export function remainingUsage(feature: ResolvedFeature, used: number) {
  if (!feature.enabled) return 0;
  if (feature.limit === null) return null;
  return Math.max(0, feature.limit - used);
}
