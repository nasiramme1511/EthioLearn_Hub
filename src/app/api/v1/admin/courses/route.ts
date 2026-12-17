import { requireAdminWriteAuth, requireAuth } from "@/lib/auth/context";
import { clientKey, rateLimit } from "@/lib/cache/rate-limit";
import { errors } from "@/lib/validation/errors";
import { handle, ok, paginationMeta, parseBody, parseQuery } from "@/lib/validation/api";
import { adminListQuerySchema, createCourse, createCourseSchema, listCourses } from "@/modules/administration";

export async function GET(request: Request) {
  return handle(async () => {
    const auth = await requireAuth();
    const query = parseQuery(request, adminListQuerySchema);
    const { items, total } = await listCourses(auth, query);
    return ok(items, paginationMeta(query.page, query.limit, total));
  });
}

export async function POST(request: Request) {
  return handle(async () => {
    const auth = await requireAdminWriteAuth(request);
    const limit = await rateLimit(`admin-write:${await clientKey(request, auth.userId)}`, 60, 60);
    if (!limit.allowed) throw errors.rateLimited();
    const body = await parseBody(request, createCourseSchema);
    return ok(await createCourse(auth, body), undefined, 201);
  });
}
