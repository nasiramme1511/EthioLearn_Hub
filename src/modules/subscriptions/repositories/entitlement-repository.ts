import type { UsagePeriod } from "@/generated/prisma/client";
import { prisma } from "@/lib/db/prisma";

export async function findEntitlementData(userId: string | null) {
  const now = new Date();
  if (userId) {
    await prisma.subscription.updateMany({
      where: {
        userId,
        status: { in: ["ACTIVE", "TRIALING"] },
        endsAt: { lte: now },
      },
      data: { status: "EXPIRED" },
    });
  }
  const [activeSubscription, defaultPlan] = await Promise.all([
    userId
      ? prisma.subscription.findFirst({
          where: {
            userId,
            status: { in: ["ACTIVE", "TRIALING"] },
            startsAt: { lte: now },
            OR: [{ endsAt: null }, { endsAt: { gt: now } }],
          },
          include: { plan: { include: { features: true } } },
          orderBy: { startsAt: "desc" },
        })
      : Promise.resolve(null),
    prisma.plan.findFirst({ where: { isDefault: true, isActive: true }, include: { features: true } }),
  ]);

  const plan = activeSubscription?.plan ?? defaultPlan;
  if (!plan) return null;
  return {
    plan,
    subscription: activeSubscription,
    features: plan.features,
    isPremium: Boolean(activeSubscription && plan.key !== "FREE"),
  };
}

export async function listPlans() {
  return prisma.plan.findMany({
    where: { isActive: true },
    include: { features: true },
    orderBy: [{ sortOrder: "asc" }, { priceMinor: "asc" }],
  });
}

export async function getUsageCount(userId: string, featureKey: string, periodKey: string) {
  const record = await prisma.usageRecord.findUnique({
    where: { userId_featureKey_periodKey: { userId, featureKey, periodKey } },
  });
  return record?.count ?? 0;
}

export async function tryConsumeUsage(
  userId: string,
  featureKey: string,
  period: UsagePeriod,
  periodKey: string,
  limit: number,
) {
  return prisma.$transaction(async (tx) => {
    await tx.usageRecord.upsert({
      where: { userId_featureKey_periodKey: { userId, featureKey, periodKey } },
      update: {},
      create: { userId, featureKey, period, periodKey, count: 0 },
    });
    const updated = await tx.usageRecord.updateMany({
      where: {
        userId,
        featureKey,
        periodKey,
        count: { lt: limit },
      },
      data: { count: { increment: 1 } },
    });
    return updated.count === 1;
  });
}

export async function releaseUsage(userId: string, featureKey: string, periodKey: string) {
  await prisma.usageRecord.updateMany({
    where: { userId, featureKey, periodKey, count: { gt: 0 } },
    data: { count: { decrement: 1 } },
  });
}
