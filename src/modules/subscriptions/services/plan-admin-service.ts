import type { z } from "zod";
import { requirePermission, type AuthContext } from "@/lib/auth/context";
import { errors } from "@/lib/validation/errors";
import { updatePlanSchema } from "../schemas/plan-admin-schemas";
import * as repository from "../repositories/plan-admin-repository";

type PlanUpdate = z.infer<typeof updatePlanSchema>;

function requireGlobalPlanManager(context: AuthContext) {
  requirePermission(context, "settings:write");
  if (!context.isGlobal) throw errors.forbidden("Only central administrators can manage subscription plans.");
}

export async function listManagedPlans(context: AuthContext) {
  requireGlobalPlanManager(context);
  return repository.listManagedPlans();
}

export async function updateManagedPlan(
  context: AuthContext,
  planId: string,
  input: PlanUpdate,
) {
  requireGlobalPlanManager(context);
  const current = await repository.findPlan(planId);
  if (!current) throw errors.notFound("Subscription plan not found");
  if (current.isDefault && (!input.isActive || input.priceMinor !== 0)) {
    throw errors.badRequest("The default Free plan must remain active and free.");
  }
  if (!current.isDefault && input.priceMinor === 0) {
    throw errors.badRequest("Only the default plan can have a zero price.");
  }
  return repository.updatePlan(context.userId, planId, input);
}
