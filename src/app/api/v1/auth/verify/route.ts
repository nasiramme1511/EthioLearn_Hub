import { clientKey, rateLimit } from "@/lib/cache/rate-limit";
import { errors } from "@/lib/validation/errors";
import { handle, ok, parseBody } from "@/lib/validation/api";
import { verifySchema } from "@/modules/auth/schemas/account-schemas";
import { verifyEmail } from "@/modules/auth/services/account-service";

export async function POST(request: Request) {
  return handle(async () => {
    const limit = await rateLimit(`verify:${await clientKey(request)}`, 10, 900);
    if (!limit.allowed) throw errors.rateLimited();
    const body = await parseBody(request, verifySchema);
    return ok(await verifyEmail(body.token));
  });
}
