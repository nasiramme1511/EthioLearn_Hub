import { getAuthContext } from "@/lib/auth/context";
import { handle, ok } from "@/lib/validation/api";
import { getMaterialDetail } from "@/modules/learning";

export async function GET(_request: Request, context: { params: Promise<{ materialId: string }> }) {
  return handle(async () => {
    const auth = await getAuthContext();
    const { materialId } = await context.params;
    return ok(await getMaterialDetail(materialId, auth?.userId ?? null));
  });
}
