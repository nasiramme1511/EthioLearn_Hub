import { handle, ok } from "@/lib/validation/api";
import { getExamDetail } from "@/modules/academic/services/catalog-service";

export async function GET(_request: Request, context: { params: Promise<{ examId: string }> }) {
  return handle(async () => {
    const { examId } = await context.params;
    return ok(await getExamDetail(examId));
  });
}
