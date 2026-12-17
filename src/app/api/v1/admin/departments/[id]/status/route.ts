import { requireAdminWriteAuth } from "@/lib/auth/context";
import { handle, ok, parseBody } from "@/lib/validation/api";
import { setDepartmentStatus, statusToggleSchema } from "@/modules/administration";

export async function PATCH(request: Request, context: { params: Promise<{ id: string }> }) {
  return handle(async () => {
    const auth = await requireAdminWriteAuth(request);
    const { id } = await context.params;
    const body = await parseBody(request, statusToggleSchema);
    return ok(await setDepartmentStatus(auth, id, body.isActive));
  });
}
