import type { ExamCategoryKey } from "@/generated/prisma/client";
import { errors } from "@/lib/validation/errors";
export { FEATURE_KEYS } from "../domain/entitlements";

import {
  FEATURE_KEYS,
  isSubscriptionActive,
  resolveFeature,
  usagePeriodKey,
  type ResolvedFeature,
} from "../domain/entitlements";
import * as repository from "../repositories/entitlement-repository";

export interface EntitlementSnapshot {
  planKey: string;
  planName: string;
  isPremium: boolean;
  features: Record<string, ResolvedFeature>;
  used: Record<string, number>;
}

const FEATURE_MESSAGES: Record<string, string> = {
  [FEATURE_KEYS.fullArchive]: "This examination is included in Premium.",
  [FEATURE_KEYS.practicePerDay]: "Your daily practice allowance has been used. Premium includes a higher limit.",
  [FEATURE_KEYS.advancedAnalytics]: "Advanced analytics is included in Premium.",
  [FEATURE_KEYS.aiMessagesPerDay]: "AI explanations are included in Premium.",
  [FEATURE_KEYS.premiumMaterials]: "This learning resource is included in Premium.",
  [FEATURE_KEYS.detailedExplanations]: "Detailed explanations are included in Premium.",
};

export async function getEntitlements(userId: string | null): Promise<EntitlementSnapshot> {
  const data = await repository.findEntitlementData(userId);
  if (!data) throw errors.notFound("No active subscription plan is configured");
  const active = isSubscriptionActive(data.subscription);
  const features = Object.fromEntries(
    data.features.map((feature) => [feature.featureKey, resolveFeature(data.features, feature.featureKey)]),
  );

  const used: Record<string, number> = {};
  if (userId) {
    await Promise.all(
      data.features
        .filter((feature) => feature.period && feature.limitValue !== null)
        .map(async (feature) => {
          const featureState = features[feature.featureKey]!;
          used[feature.featureKey] = await repository.getUsageCount(
            userId,
            feature.featureKey,
            usagePeriodKey(featureState.period!),
          );
        }),
    );
  }

  return {
    planKey: data.plan.key,
    planName: data.plan.name,
    isPremium: active && data.plan.key !== "FREE",
    features,
    used,
  };
}

export async function assertFeature(userId: string | null, featureKey: string) {
  const snapshot = await getEntitlements(userId);
  const feature = snapshot.features[featureKey];
  if (!feature || !feature.enabled) {
    throw errors.entitlement(FEATURE_MESSAGES[featureKey] ?? "This feature is not available on your plan.");
  }
  return { snapshot, feature };
}

export async function consumeFeature(userId: string, featureKey: string, reservedPeriodKey?: string) {
  const { snapshot, feature } = await assertFeature(userId, featureKey);
  if (feature.limit === null || !feature.period) return snapshot;
  const periodKey = reservedPeriodKey ?? usagePeriodKey(feature.period);
  const consumed = await repository.tryConsumeUsage(
    userId,
    featureKey,
    feature.period,
    periodKey,
    feature.limit,
  );
  if (!consumed) {
    throw errors.entitlement(FEATURE_MESSAGES[featureKey] ?? "Your allowance for this feature has been used.");
  }
  return snapshot;
}

export async function releaseFeature(userId: string, featureKey: string, periodKey: string) {
  await repository.releaseUsage(userId, featureKey, periodKey);
}

export async function assertExamAccess(userId: string | null, exam: { isPremium: boolean; category: ExamCategoryKey }) {
  if (exam.isPremium) await assertFeature(userId, FEATURE_KEYS.fullArchive);
  return true;
}

export async function getPlanCatalog() {
  return repository.listPlans();
}
