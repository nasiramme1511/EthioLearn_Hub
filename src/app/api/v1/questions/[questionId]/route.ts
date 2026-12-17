import { handle, ok } from "@/lib/validation/api";
import { getQuestionBankDetail } from "@/modules/questions/services/question-discovery-service";

export async function GET(_request: Request, context: { params: Promise<{ questionId: string }> }) {
  return handle(async () => {
    const { questionId } = await context.params;
    return ok(await getQuestionBankDetail(questionId));
  });
}
