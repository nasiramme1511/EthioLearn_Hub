import { handle, ok } from "@/lib/validation/api";
import { clientKey, rateLimit } from "@/lib/cache/rate-limit";
import { errors } from "@/lib/validation/errors";
import { processPaymentWebhook } from "@/modules/subscriptions/services/billing-service";

export const runtime = "nodejs";

export async function POST(request: Request) {
  return handle(async () => {
    const limit = await rateLimit(`payment-webhook:${await clientKey(request)}`, 120, 60);
    if (!limit.allowed) throw errors.rateLimited();
    const rawBody = await request.text();
    if (rawBody.length > 64_000) {
      return Response.json(
        { success: false, error: { code: "BAD_REQUEST", message: "Webhook payload is too large." } },
        { status: 400 },
      );
    }
    const signatures = [
      request.headers.get("x-chapa-signature"),
      request.headers.get("chapa-signature"),
    ].filter((signature): signature is string => Boolean(signature));
    return ok(await processPaymentWebhook(rawBody, signatures));
  });
}
