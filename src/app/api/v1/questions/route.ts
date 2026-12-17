import { handle, ok, paginationMeta, parseQuery } from "@/lib/validation/api";
import { studentQuestionQuerySchema } from "@/modules/questions/schemas/question-schemas";
import { searchQuestionBank } from "@/modules/questions/services/question-discovery-service";

export async function GET(request: Request) {
  return handle(async () => {
    const query = parseQuery(request, studentQuestionQuerySchema);
    const result = await searchQuestionBank(query);
    return ok(result.items, paginationMeta(result.page, result.limit, result.total));
  });
}
