import { z } from "zod";
import { handle } from "@/lib/validation/api";
import { clientKey, rateLimit } from "@/lib/cache/rate-limit";
import { errors } from "@/lib/validation/errors";
import { processProviderCallback } from "@/modules/subscriptions/services/billing-service";

const callbackSchema = z.object({
  trx_ref: z.string().trim().min(1).max(64).optional(),
  tx_ref: z.string().trim().min(1).max(64).optional(),
});

export async function GET(request: Request) {
  return handle(async () => {
    const limit = await rateLimit(`payment-callback:${await clientKey(request)}`, 60, 60);
    if (!limit.allowed) throw errors.rateLimited();
    const url = new URL(request.url);
    let reference = url.searchParams.get("trx_ref") ?? url.searchParams.get("tx_ref");
    if (!reference && request.body) {
      const body = await request.text();
      if (body.length > 4_000) throw errors.badRequest("Callback payload is too large.");
      let raw: unknown;
      try {
        raw = JSON.parse(body);
      } catch {
        throw errors.badRequest("Invalid payment callback payload.");
      }
      const parsed = callbackSchema.safeParse(raw);
      if (!parsed.success) throw errors.validation(parsed.error.flatten());
      reference = parsed.data.trx_ref ?? parsed.data.tx_ref ?? null;
    }
    if (!reference || reference.length > 64) throw errors.badRequest("Payment reference is missing.");

    await processProviderCallback(reference);
    const appUrl = process.env.NEXT_PUBLIC_APP_URL ?? new URL(request.url).origin;
    return Response.redirect(
      new URL(`/billing?payment=${encodeURIComponent(reference)}`, appUrl),
      303,
    );
  });
}
