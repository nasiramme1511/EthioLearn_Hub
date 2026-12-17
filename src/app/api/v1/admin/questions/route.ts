import { requireAdminWriteAuth, requireAuth } from "@/lib/auth/context";
import { clientKey, rateLimit } from "@/lib/cache/rate-limit";
import { errors } from "@/lib/validation/errors";
import { handle, ok, paginationMeta, parseBody, parseQuery } from "@/lib/validation/api";
import { createQuestionSchema, questionListQuerySchema } from "@/modules/questions/schemas/question-schemas";
import { createQuestion, listQuestions } from "@/modules/questions/services/question-admin-service";

export async function GET(request: Request) {
  return handle(async () => {
    const auth = await requireAuth();
    const query = parseQuery(request, questionListQuerySchema);
    const { items, total } = await listQuestions(auth, query);
    return ok(items, paginationMeta(query.page, query.limit, total));
  });
}

export async function POST(request: Request) {
  return handle(async () => {
    const auth = await requireAdminWriteAuth(request);
    const limit = await rateLimit(`admin-question-write:${await clientKey(request, auth.userId)}`, 60, 60);
    if (!limit.allowed) throw errors.rateLimited();
    const body = await parseBody(request, createQuestionSchema);
    return ok(await createQuestion(auth, body), undefined, 201);
  });
}
