import { requireAuth } from "@/lib/auth/context";
import { handle, ok } from "@/lib/validation/api";
import { getQuestionFormOptions } from "@/modules/questions/services/question-admin-service";

export async function GET() {
  return handle(async () => {
    const auth = await requireAuth();
    return ok(await getQuestionFormOptions(auth));
  });
}
