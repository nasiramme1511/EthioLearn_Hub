import {
  getStudentDashboardCategories,
  searchExams,
} from "@/modules/academic/services/catalog-service";
import { listMaterials, materialListQuerySchema } from "@/modules/learning";
import { remainingUsage } from "@/modules/subscriptions/domain/entitlements";
import { FEATURE_KEYS, getEntitlements } from "@/modules/subscriptions/services/entitlement-service";
import { aggregateWeakTopics, type DashboardSnapshot } from "../domain/dashboard";
import { greetingName } from "../domain/student-dashboard";
import * as repository from "../repositories/dashboard-repository";

export async function getDashboardData(userId: string, name: string | null): Promise<DashboardSnapshot & { recommendedExams: Awaited<ReturnType<typeof searchExams>>["items"] }> {
  const [activeAttempts, stats, recentResults, breakdownResults, recentActivities, bookmarks, learningProgress, entitlements] =
    await Promise.all([
      repository.getActiveAttempts(userId),
      repository.getDashboardStats(userId),
      repository.getRecentResults(userId),
      repository.getBreakdownResults(userId),
      repository.getRecentActivities(userId),
      repository.getBookmarks(userId),
      repository.getLearningProgress(userId),
      getEntitlements(userId),
    ]);

  const advanced = entitlements.features[FEATURE_KEYS.advancedAnalytics]?.enabled ?? false;
  const scoreTrend = advanced ? await repository.getScoreTrend(userId) : [];
  const weakTopics = advanced ? aggregateWeakTopics(breakdownResults) : [];
  const practiceFeature = entitlements.features[FEATURE_KEYS.practicePerDay];
  const practiceRemaining = practiceFeature
    ? remainingUsage(practiceFeature, entitlements.used[FEATURE_KEYS.practicePerDay] ?? 0)
    : null;

  const recommended = await searchExams({ sort: "popular", limit: "3" });
  const recommendedExams = recommended.items.filter((exam) => !exam.isPremium || entitlements.isPremium);

  return {
    name,
    planName: entitlements.planName,
    isPremium: entitlements.isPremium,
    totals: stats,
    practiceRemaining,
    activeAttempts,
    recentResults,
    recentActivities,
    bookmarks,
    learningProgress,
    scoreTrend,
    weakTopics,
    recommendedExams,
  };
}

/**
 * Full authenticated dashboard snapshot for the redesigned student experience.
 * All counts and lists come from server-side repositories scoped to the user
 * (progress/history) or published catalog data (categories/exams/materials).
 */
export async function getStudentDashboard(userId: string, name: string | null) {
  const materialQuery = materialListQuerySchema.parse({ page: 1, limit: 3 });
  const [base, categories, newestExams, recentMaterials, identity, overallProgress, entitlements] =
    await Promise.all([
      getDashboardData(userId, name),
      getStudentDashboardCategories(),
      searchExams({ sort: "newest", limit: "4" }),
      listMaterials(materialQuery),
      repository.getStudentIdentity(userId),
      repository.getOverallLearningProgress(userId),
      getEntitlements(userId),
    ]);

  const premiumMaterialsEnabled =
    entitlements.features[FEATURE_KEYS.premiumMaterials]?.enabled ?? false;
  const recommendedIds = new Set(base.recommendedExams.map((exam) => exam.id));
  const recentlyPublished = newestExams.items
    .filter((exam) => !exam.isPremium || entitlements.isPremium)
    .filter((exam) => !recommendedIds.has(exam.id))
    .slice(0, 4);
  const accessibleMaterials = recentMaterials.items
    .filter((material) => !material.isPremium || premiumMaterialsEnabled)
    .slice(0, 3);
  const practiceFeature = entitlements.features[FEATURE_KEYS.practicePerDay];

  return {
    ...base,
    displayName: greetingName(name, identity?.firstName),
    avatarUrl: identity?.avatarUrl ?? null,
    categories,
    recentlyPublished,
    recentMaterials: accessibleMaterials,
    overallProgress,
    practiceLimit: practiceFeature?.limit ?? null,
    practiceUsed: entitlements.used[FEATURE_KEYS.practicePerDay] ?? 0,
  };
}

export async function getStudentHeaderIdentity(userId: string) {
  return repository.getStudentIdentity(userId);
}

export async function getStudentProfile(userId: string) {
  return repository.getStudentProfileOverview(userId);
}

export async function getStudentProfilePage(userId: string, name: string | null) {
  const [profile, totals, overallProgress, entitlements] = await Promise.all([
    repository.getStudentProfileOverview(userId),
    repository.getDashboardStats(userId),
    repository.getOverallLearningProgress(userId),
    getEntitlements(userId),
  ]);
  return {
    profile,
    displayName: greetingName(profile?.profile?.firstName ?? name, null),
    totals,
    overallProgress,
    planName: entitlements.planName,
    isPremium: entitlements.isPremium,
  };
}
