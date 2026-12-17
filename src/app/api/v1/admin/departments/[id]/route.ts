import { requireAdminWriteAuth, requireAuth } from "@/lib/auth/context";
import { handle, ok, parseBody } from "@/lib/validation/api";
import { getDepartment, updateDepartment, updateDepartmentSchema } from "@/modules/administration";

export async function GET(_request: Request, context: { params: Promise<{ id: string }> }) {
  return handle(async () => {
    const auth = await requireAuth();
    const { id } = await context.params;
    return ok(await getDepartment(auth, id));
  });
}

export async function PATCH(request: Request, context: { params: Promise<{ id: string }> }) {
  return handle(async () => {
    const auth = await requireAdminWriteAuth(request);
    const { id } = await context.params;
    const body = await parseBody(request, updateDepartmentSchema);
    return ok(await updateDepartment(auth, id, body));
  });
}
