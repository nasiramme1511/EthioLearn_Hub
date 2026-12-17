import { requireAuth } from "@/lib/auth/context";
import { clientKey, rateLimit } from "@/lib/cache/rate-limit";
import { errors } from "@/lib/validation/errors";
import { handle, ok, parseBody } from "@/lib/validation/api";
import { answerSchema } from "@/modules/examinations/schemas/attempt-schemas";
import { saveAnswer } from "@/modules/examinations/services/attempt-service";

export async function PUT(request: Request, context: { params: Promise<{ attemptId: string }> }) {
  return handle(async () => {
    const auth = await requireAuth();
    const limit = await rateLimit(`answer:${await clientKey(request, auth.userId)}`, 300, 900);
    if (!limit.allowed) throw errors.rateLimited("Too many answer saves");
    const body = await parseBody(request, answerSchema);
    const { attemptId } = await context.params;
    return ok(await saveAnswer({ attemptId, userId: auth.userId, ...body }));
  });
}
