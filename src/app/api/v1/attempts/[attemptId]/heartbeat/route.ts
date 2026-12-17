import { requireAuth } from "@/lib/auth/context";
import { enforceRateLimit } from "@/lib/cache/rate-limit";
import { handle, ok } from "@/lib/validation/api";
import { heartbeat } from "@/modules/examinations/services/attempt-service";

export async function POST(request: Request, context: { params: Promise<{ attemptId: string }> }) {
  return handle(async () => {
    const auth = await requireAuth();
    await enforceRateLimit(request, "attempt-write", auth.userId, 1200, 60);
    const { attemptId } = await context.params;
    return ok(await heartbeat(attemptId, auth.userId));
  });
}
