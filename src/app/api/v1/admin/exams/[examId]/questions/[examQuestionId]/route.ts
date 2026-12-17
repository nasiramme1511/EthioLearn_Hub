import { requireAdminWriteAuth } from "@/lib/auth/context";
import { handle, ok, parseBody } from "@/lib/validation/api";
import { examQuestionUpdateSchema } from "@/modules/examinations/schemas/exam-admin-schemas";
import { removeExamQuestion, updateExamQuestion } from "@/modules/examinations/services/exam-admin-service";

export async function PATCH(
  request: Request,
  context: { params: Promise<{ examId: string; examQuestionId: string }> },
) {
  return handle(async () => {
    const auth = await requireAdminWriteAuth(request);
    const { examId, examQuestionId } = await context.params;
    const body = await parseBody(request, examQuestionUpdateSchema);
    return ok(await updateExamQuestion(auth, examId, examQuestionId, body));
  });
}

export async function DELETE(
  request: Request,
  context: { params: Promise<{ examId: string; examQuestionId: string }> },
) {
  return handle(async () => {
    const auth = await requireAdminWriteAuth(request);
    const { examId, examQuestionId } = await context.params;
    return ok(await removeExamQuestion(auth, examId, examQuestionId));
  });
}
