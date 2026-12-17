import { requireAuth } from "@/lib/auth/context";
import { handle, ok, paginationMeta, parseQuery } from "@/lib/validation/api";
import { listAdminUsers, userListQuerySchema } from "@/modules/administration";

export async function GET(request: Request) {
  return handle(async () => {
    const auth = await requireAuth();
    const query = parseQuery(request, userListQuerySchema);
    const { items, total } = await listAdminUsers(auth, query);
    return ok(items, paginationMeta(query.page, query.limit, total));
  });
}
