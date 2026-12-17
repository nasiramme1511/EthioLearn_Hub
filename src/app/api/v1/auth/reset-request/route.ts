import { clientKey, rateLimit } from "@/lib/cache/rate-limit";
import { errors } from "@/lib/validation/errors";
import { handle, ok, parseBody } from "@/lib/validation/api";
import { resetRequestSchema } from "@/modules/auth/schemas/account-schemas";
import { requestPasswordReset } from "@/modules/auth/services/account-service";

export async function POST(request: Request) {
  return handle(async () => {
    const limit = await rateLimit(`reset:${await clientKey(request)}`, 5, 900);
    if (!limit.allowed) throw errors.rateLimited();
    const body = await parseBody(request, resetRequestSchema);
    return ok(await requestPasswordReset(body.email));
  });
}
