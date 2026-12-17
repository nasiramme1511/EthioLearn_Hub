import type { z } from "zod";
import { prisma } from "@/lib/db/prisma";
import { recordAudit } from "@/modules/administration/repositories/academic-admin-repository";
import type { updatePlanSchema } from "../schemas/plan-admin-schemas";

type PlanUpdate = z.infer<typeof updatePlanSchema>;

export function listManagedPlans() {
  return prisma.plan.findMany({
    include: { features: { orderBy: { featureKey: "asc" } } },
    orderBy: [{ sortOrder: "asc" }, { priceMinor: "asc" }],
  });
}

export function findPlan(planId: string) {
  return prisma.plan.findUnique({
    where: { id: planId },
    select: { id: true, key: true, name: true, isDefault: true, isActive: true, priceMinor: true },
  });
}

export async function updatePlan(actorId: string, planId: string, input: PlanUpdate) {
  return prisma.$transaction(async (tx) => {
    const plan = await tx.plan.update({
      where: { id: planId },
      data: {
        name: input.name,
        description: input.description,
        priceMinor: input.priceMinor,
        currency: input.currency,
        billingPeriod: input.billingPeriod,
        isActive: input.isActive,
        features: {
          deleteMany: {},
          create: input.features.map((feature) => ({
            featureKey: feature.featureKey,
            limitValue: feature.limitValue,
            period: feature.period,
            isEnabled: feature.isEnabled,
            description: feature.description,
          })),
        },
      },
      include: { features: { orderBy: { featureKey: "asc" } } },
    });
    await recordAudit(tx, {
      actorId,
      action: "UPDATE",
      entityType: "Plan",
      entityId: plan.id,
      description: `Updated subscription plan ${plan.key}`,
      metadata: {
        key: plan.key,
        name: plan.name,
        priceMinor: plan.priceMinor,
        currency: plan.currency,
        featureCount: plan.features.length,
      },
    });
    return plan;
  });
}
