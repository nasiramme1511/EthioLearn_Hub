import { z } from "zod";
import { requireAdminWriteAuth, requireAuth } from "@/lib/auth/context";
import { handle, ok, parseBody, parseQuery } from "@/lib/validation/api";
import { examQuestionAddSchema } from "@/modules/examinations/schemas/exam-admin-schemas";
import { addExamQuestion, getExam, listExamQuestionOptions } from "@/modules/examinations/services/exam-admin-service";

const querySchema = z.object({
  search: z.string().trim().max(160).optional(),
  courseId: z.uuid().optional(),
});

export async function GET(request: Request, context: { params: Promise<{ examId: string }> }) {
  return handle(async () => {
    const auth = await requireAuth();
    const { examId } = await context.params;
    const exam = await getExam(auth, examId);
    const query = parseQuery(request, querySchema);
    return ok(
      await listExamQuestionOptions(auth, {
        universityId: exam.universityId,
        courseId: query.courseId ?? exam.courseId,
        search: query.search,
      }),
    );
  });
}

export async function POST(request: Request, context: { params: Promise<{ examId: string }> }) {
  return handle(async () => {
    const auth = await requireAdminWriteAuth(request);
    const { examId } = await context.params;
    const body = await parseBody(request, examQuestionAddSchema);
    return ok(await addExamQuestion(auth, examId, body), undefined, 201);
  });
}
