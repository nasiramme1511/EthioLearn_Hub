import { requireAdminWriteAuth } from "@/lib/auth/context";
import { handle, ok, parseBody } from "@/lib/validation/api";
import { examQuestionReorderSchema } from "@/modules/examinations/schemas/exam-admin-schemas";
import { reorderExamQuestions } from "@/modules/examinations/services/exam-admin-service";

export async function POST(request: Request, context: { params: Promise<{ examId: string }> }) {
  return handle(async () => {
    const auth = await requireAdminWriteAuth(request);
    const { examId } = await context.params;
    const body = await parseBody(request, examQuestionReorderSchema);
    return ok(await reorderExamQuestions(auth, examId, body));
  });
}
