import { requireAuth } from "@/lib/auth/context";
import { handle, ok } from "@/lib/validation/api";
import { getResult } from "@/modules/results/services/result-service";

export async function GET(_request: Request, context: { params: Promise<{ resultId: string }> }) {
  return handle(async () => {
    const auth = await requireAuth();
    const { resultId } = await context.params;
    return ok(await getResult(auth.userId, resultId));
  });
}
