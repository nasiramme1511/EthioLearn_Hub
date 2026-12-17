import { requireAuth } from "@/lib/auth/context";
import { handle, ok } from "@/lib/validation/api";
import { getAttemptState } from "@/modules/examinations/services/attempt-service";

export async function GET(_request: Request, context: { params: Promise<{ attemptId: string }> }) {
  return handle(async () => {
    const auth = await requireAuth();
    const { attemptId } = await context.params;
    return ok(await getAttemptState(attemptId, auth.userId));
  });
}
