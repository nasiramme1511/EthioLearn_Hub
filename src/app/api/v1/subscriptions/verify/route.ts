import { z } from "zod";
import { requireAuth } from "@/lib/auth/context";
import { handle, ok, parseBody } from "@/lib/validation/api";
import { clientKey, rateLimit } from "@/lib/cache/rate-limit";
import { errors } from "@/lib/validation/errors";
import { verifyPaymentForUser } from "@/modules/subscriptions/services/billing-service";

const verifySchema = z.object({ reference: z.string().trim().min(1).max(64) });

export async function POST(request: Request) {
  return handle(async () => {
    const auth = await requireAuth();
    const limit = await rateLimit(`payment-verify:${await clientKey(request, auth.userId)}`, 30, 900);
    if (!limit.allowed) throw errors.rateLimited("Too many verification attempts. Try again later.");
    const body = await parseBody(request, verifySchema);
    return ok(await verifyPaymentForUser(auth.userId, body.reference));
  });
}
