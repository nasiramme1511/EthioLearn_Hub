import { requireAdminWriteAuth, requireAuth } from "@/lib/auth/context";
import { handle, ok, parseBody } from "@/lib/validation/api";
import { updateExamSchema } from "@/modules/examinations/schemas/exam-admin-schemas";
import { getExam, updateExam } from "@/modules/examinations/services/exam-admin-service";

export async function GET(_request: Request, context: { params: Promise<{ examId: string }> }) {
  return handle(async () => {
    const auth = await requireAuth();
    const { examId } = await context.params;
    return ok(await getExam(auth, examId));
  });
}

export async function PATCH(request: Request, context: { params: Promise<{ examId: string }> }) {
  return handle(async () => {
    const auth = await requireAdminWriteAuth(request);
    const { examId } = await context.params;
    const body = await parseBody(request, updateExamSchema);
    return ok(await updateExam(auth, examId, body));
  });
}
