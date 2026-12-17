import { requireAdminWriteAuth, requireAuth } from "@/lib/auth/context";
import { handle, ok, parseBody } from "@/lib/validation/api";
import { updateQuestionSchema } from "@/modules/questions/schemas/question-schemas";
import { getQuestion, updateQuestion } from "@/modules/questions/services/question-admin-service";

export async function GET(_request: Request, context: { params: Promise<{ questionId: string }> }) {
  return handle(async () => {
    const auth = await requireAuth();
    const { questionId } = await context.params;
    return ok(await getQuestion(auth, questionId));
  });
}

export async function PATCH(request: Request, context: { params: Promise<{ questionId: string }> }) {
  return handle(async () => {
    const auth = await requireAdminWriteAuth(request);
    const { questionId } = await context.params;
    const body = await parseBody(request, updateQuestionSchema);
    return ok(await updateQuestion(auth, questionId, body));
  });
}
