import { z } from "zod";
import { requireAuth } from "@/lib/auth/context";
import { enforceRateLimit } from "@/lib/cache/rate-limit";
import { handle, ok, parseBody } from "@/lib/validation/api";
import { cancelSubscriptionAtPeriodEnd } from "@/modules/subscriptions/services/billing-service";

const cancelSchema = z.object({ subscriptionId: z.uuid() });

export async function POST(request: Request) {
  return handle(async () => {
    const auth = await requireAuth();
    await enforceRateLimit(request, "subscription-cancel", auth.userId, 10, 900);
    const body = await parseBody(request, cancelSchema);
    return ok(await cancelSubscriptionAtPeriodEnd(auth.userId, body.subscriptionId));
  });
}
