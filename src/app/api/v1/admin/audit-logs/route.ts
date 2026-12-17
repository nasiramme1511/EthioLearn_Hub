import { requireAuth } from "@/lib/auth/context";
import { handle, ok, paginationMeta, parseQuery } from "@/lib/validation/api";
import { auditLogQuerySchema, listAuditLogs } from "@/modules/administration";

export async function GET(request: Request) {
  return handle(async () => {
    const auth = await requireAuth();
    const query = parseQuery(request, auditLogQuerySchema);
    const { items, total } = await listAuditLogs(auth, query);
    return ok(items, paginationMeta(query.page, query.limit, total));
  });
}
