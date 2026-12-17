import { requireAuth } from "@/lib/auth/context";
import { enforceRateLimit } from "@/lib/cache/rate-limit";
import { handle, ok, parseBody } from "@/lib/validation/api";
import { currentQuestionSchema } from "@/modules/examinations/schemas/attempt-schemas";
import { setCurrentQuestion } from "@/modules/examinations/services/attempt-service";

export async function POST(request: Request, context: { params: Promise<{ attemptId: string }> }) {
  return handle(async () => {
    const auth = await requireAuth();
    await enforceRateLimit(request, "attempt-write", auth.userId, 1200, 60);
    const body = await parseBody(request, currentQuestionSchema);
    const { attemptId } = await context.params;
    return ok(await setCurrentQuestion({ attemptId, userId: auth.userId, ...body }));
  });
}
