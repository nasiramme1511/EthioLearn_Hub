import { z } from "zod";
import { requireAdminWriteAuth } from "@/lib/auth/context";
import { handle, ok, parseBody } from "@/lib/validation/api";
import { clientKey, rateLimit } from "@/lib/cache/rate-limit";
import { errors } from "@/lib/validation/errors";
import { updatePlanSchema } from "@/modules/subscriptions/schemas/plan-admin-schemas";
import { updateManagedPlan } from "@/modules/subscriptions/services/plan-admin-service";

const paramsSchema = z.uuid();

export async function PATCH(
  request: Request,
  context: { params: Promise<{ planId: string }> },
) {
  return handle(async () => {
    const auth = await requireAdminWriteAuth(request);
    const limit = await rateLimit(`admin-plan:${await clientKey(request, auth.userId)}`, 30, 60);
    if (!limit.allowed) throw errors.rateLimited();
    const { planId } = await context.params;
    const validPlanId = paramsSchema.safeParse(planId);
    if (!validPlanId.success) {
      throw errors.validation(validPlanId.error.flatten());
    }
    const body = await parseBody(request, updatePlanSchema);
    return ok(await updateManagedPlan(auth, planId, body));
  });
}
