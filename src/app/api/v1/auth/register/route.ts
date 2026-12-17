import { clientKey, rateLimit } from "@/lib/cache/rate-limit";
import { errors } from "@/lib/validation/errors";
import { handle, ok, parseBody } from "@/lib/validation/api";
import { registerSchema } from "@/modules/auth/schemas/account-schemas";
import { register } from "@/modules/auth/services/account-service";

export async function POST(request: Request) {
  return handle(async () => {
    const limit = await rateLimit(`register:${await clientKey(request)}`, 5, 900);
    if (!limit.allowed) throw errors.rateLimited("Too many registration attempts");
    const body = await parseBody(request, registerSchema);
    // confirmPassword is validation-only and is never passed to the service.
    return ok(
      await register({ name: body.name, email: body.email, password: body.password }),
      undefined,
      201,
    );
  });
}
