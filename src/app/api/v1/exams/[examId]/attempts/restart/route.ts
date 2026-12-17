import { requireAuth } from "@/lib/auth/context";
import { enforceRateLimit } from "@/lib/cache/rate-limit";
import { handle, ok } from "@/lib/validation/api";
import { restartPractice } from "@/modules/examinations/services/attempt-service";

export async function POST(request: Request, context: { params: Promise<{ examId: string }> }) {
  return handle(async () => {
    const auth = await requireAuth();
    await enforceRateLimit(request, "attempt-restart", auth.userId, 20, 900);
    const { examId } = await context.params;
    return ok(await restartPractice(auth.userId, examId));
  });
}
