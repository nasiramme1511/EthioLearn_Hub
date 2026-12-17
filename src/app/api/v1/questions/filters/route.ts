import { z } from "zod";
import { handle, ok, parseQuery } from "@/lib/validation/api";
import { getQuestionBankFilters } from "@/modules/questions/services/question-discovery-service";

const querySchema = z.object({
  universityId: z.uuid().optional(),
  departmentId: z.uuid().optional(),
  programId: z.uuid().optional(),
  courseId: z.uuid().optional(),
  search: z.string().trim().max(160).optional(),
});

export async function GET(request: Request) {
  return handle(async () => {
    const query = parseQuery(request, querySchema);
    return ok(await getQuestionBankFilters(query));
  });
}
