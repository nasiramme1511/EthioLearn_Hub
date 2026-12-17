import { requireAuth } from "@/lib/auth/context";
import { clientKey, rateLimit } from "@/lib/cache/rate-limit";
import { errors } from "@/lib/validation/errors";
import { handle, ok, parseBody } from "@/lib/validation/api";
import { startAttemptSchema } from "@/modules/examinations/schemas/attempt-schemas";
import { startAttempt } from "@/modules/examinations/services/attempt-service";

export async function POST(request: Request, context: { params: Promise<{ examId: string }> }) {
  return handle(async () => {
    const auth = await requireAuth();
    const limit = await rateLimit(`attempt-start:${await clientKey(request, auth.userId)}`, 20, 900);
    if (!limit.allowed) throw errors.rateLimited();
    const body = await parseBody(request, startAttemptSchema);
    const { examId } = await context.params;
    return ok(await startAttempt(auth.userId, examId, body.mode, body.topicId), undefined, 201);
  });
}
