import { requireAdminWriteAuth } from "@/lib/auth/context";
import { handle, ok, parseBody } from "@/lib/validation/api";
import { questionActionSchema } from "@/modules/questions/schemas/question-schemas";
import { changeQuestionStatus } from "@/modules/questions/services/question-admin-service";

export async function POST(request: Request, context: { params: Promise<{ questionId: string }> }) {
  return handle(async () => {
    const auth = await requireAdminWriteAuth(request);
    const { questionId } = await context.params;
    const body = await parseBody(request, questionActionSchema);
    return ok(await changeQuestionStatus(auth, questionId, body));
  });
}
