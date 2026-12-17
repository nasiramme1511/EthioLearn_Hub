import { z } from "zod";

export const planFeatureInputSchema = z.object({
  featureKey: z.string().trim().min(2).max(100).regex(/^[a-zA-Z0-9._-]+$/),
  limitValue: z.number().int().min(0).nullable(),
  period: z.enum(["DAILY", "MONTHLY"]).nullable(),
  isEnabled: z.boolean(),
  description: z.string().trim().max(200).nullable(),
});

export const updatePlanSchema = z.object({
  name: z.string().trim().min(2).max(80),
  description: z.string().trim().max(500).nullable(),
  priceMinor: z.number().int().min(0).max(100_000_000),
  currency: z.string().trim().toUpperCase().regex(/^[A-Z]{3}$/).refine((currency) => {
    try {
      new Intl.NumberFormat("en", { style: "currency", currency });
      return true;
    } catch {
      return false;
    }
  }, "Currency must be a supported ISO 4217 code."),
  billingPeriod: z.enum(["MONTHLY", "YEARLY", "LIFETIME"]),
  isActive: z.boolean(),
  features: z.array(planFeatureInputSchema).max(100),
}).superRefine((input, ctx) => {
  const keys = input.features.map((feature) => feature.featureKey);
  if (new Set(keys).size !== keys.length) {
    ctx.addIssue({ code: "custom", message: "Feature keys must be unique.", path: ["features"] });
  }
  for (const [index, feature] of input.features.entries()) {
    if (
      ["practice.questionsPerDay", "ai.messagesPerDay"].includes(feature.featureKey) &&
      feature.limitValue !== null &&
      feature.limitValue > 0 &&
      feature.period === null
    ) {
      ctx.addIssue({
        code: "custom",
        message: "Metered practice and AI features require a daily or monthly quota period.",
        path: ["features", index, "period"],
      });
    }
  }
});
