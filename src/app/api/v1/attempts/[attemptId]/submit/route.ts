import { requireAuth } from "@/lib/auth/context";
import { clientKey, rateLimit } from "@/lib/cache/rate-limit";
import { errors } from "@/lib/validation/errors";
import { handle, ok } from "@/lib/validation/api";
import { submitAttempt } from "@/modules/examinations/services/attempt-service";

export async function POST(request: Request, context: { params: Promise<{ attemptId: string }> }) {
  return handle(async () => {
    const auth = await requireAuth();
    const limit = await rateLimit(`submit:${await clientKey(request, auth.userId)}`, 20, 900);
    if (!limit.allowed) throw errors.rateLimited();
    const { attemptId } = await context.params;
    return ok(await submitAttempt(attemptId, auth.userId));
  });
}
