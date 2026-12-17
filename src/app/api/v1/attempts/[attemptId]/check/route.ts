import { requireAuth } from "@/lib/auth/context";
import { clientKey, rateLimit } from "@/lib/cache/rate-limit";
import { errors } from "@/lib/validation/errors";
import { handle, ok, parseBody } from "@/lib/validation/api";
import { checkAnswerSchema } from "@/modules/examinations/schemas/attempt-schemas";
import { checkPracticeAnswer } from "@/modules/examinations/services/attempt-service";

export async function POST(request: Request, context: { params: Promise<{ attemptId: string }> }) {
  return handle(async () => {
    const auth = await requireAuth();
    const limit = await rateLimit(`check:${await clientKey(request, auth.userId)}`, 400, 900);
    if (!limit.allowed) throw errors.rateLimited();
    const body = await parseBody(request, checkAnswerSchema);
    const { attemptId } = await context.params;
    return ok(await checkPracticeAnswer({ attemptId, userId: auth.userId, ...body }));
  });
}
