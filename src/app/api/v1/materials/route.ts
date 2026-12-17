import { handle, ok, paginationMeta, parseQuery } from "@/lib/validation/api";
import { listMaterials, materialListQuerySchema } from "@/modules/learning";

export async function GET(request: Request) {
  return handle(async () => {
    const query = parseQuery(request, materialListQuerySchema);
    const { items, total } = await listMaterials(query);
    return ok(items, paginationMeta(query.page, query.limit, total));
  });
}
