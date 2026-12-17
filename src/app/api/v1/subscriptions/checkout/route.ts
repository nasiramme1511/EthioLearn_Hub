import { z } from "zod";
import { requireAuth } from "@/lib/auth/context";
import { handle, ok, parseBody } from "@/lib/validation/api";
import { clientKey, rateLimit } from "@/lib/cache/rate-limit";
import { errors } from "@/lib/validation/errors";
import { initiatePlanCheckout } from "@/modules/subscriptions/services/billing-service";

const checkoutSchema = z.object({ planId: z.uuid() });

export async function POST(request: Request) {
  return handle(async () => {
    const auth = await requireAuth();
    const limit = await rateLimit(`checkout:${await clientKey(request, auth.userId)}`, 5, 900);
    if (!limit.allowed) throw errors.rateLimited("Too many checkout attempts. Try again later.");
    const body = await parseBody(request, checkoutSchema);
    return ok(await initiatePlanCheckout(auth, body.planId), undefined, 201);
  });
}
