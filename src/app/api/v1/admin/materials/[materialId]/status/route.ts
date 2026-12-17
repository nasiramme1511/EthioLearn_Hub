import { requireAdminWriteAuth } from "@/lib/auth/context";
import { handle, ok, parseBody } from "@/lib/validation/api";
import { materialStatusSchema, setAdminMaterialStatus } from "@/modules/learning";

export async function PATCH(request: Request, context: { params: Promise<{ materialId: string }> }) {
  return handle(async () => {
    const auth = await requireAdminWriteAuth(request);
    const { materialId } = await context.params;
    const body = await parseBody(request, materialStatusSchema);
    return ok(await setAdminMaterialStatus(auth, materialId, body.status));
  });
}
