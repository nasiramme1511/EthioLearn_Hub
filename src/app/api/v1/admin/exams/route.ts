import { requireAdminWriteAuth, requireAuth } from "@/lib/auth/context";
import { clientKey, rateLimit } from "@/lib/cache/rate-limit";
import { errors } from "@/lib/validation/errors";
import { handle, ok, paginationMeta, parseBody, parseQuery } from "@/lib/validation/api";
import { createExamSchema, examListQuerySchema } from "@/modules/examinations/schemas/exam-admin-schemas";
import { createExam, listExams } from "@/modules/examinations/services/exam-admin-service";

export async function GET(request: Request) {
  return handle(async () => {
    const auth = await requireAuth();
    const query = parseQuery(request, examListQuerySchema);
    const { items, total } = await listExams(auth, query);
    return ok(items, paginationMeta(query.page, query.limit, total));
  });
}

export async function POST(request: Request) {
  return handle(async () => {
    const auth = await requireAdminWriteAuth(request);
    const limit = await rateLimit(`admin-exam-write:${await clientKey(request, auth.userId)}`, 60, 60);
    if (!limit.allowed) throw errors.rateLimited();
    const body = await parseBody(request, createExamSchema);
    return ok(await createExam(auth, body), undefined, 201);
  });
}
