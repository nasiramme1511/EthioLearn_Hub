import { requireAuth } from "@/lib/auth/context";
import { handle, ok } from "@/lib/validation/api";
import { listHistory } from "@/modules/results/services/result-service";

export async function GET(request: Request) {
  return handle(async () => {
    const auth = await requireAuth();
    const examId = new URL(request.url).searchParams.get("examId") ?? undefined;
    return ok(await listHistory(auth.userId, examId));
  });
}
