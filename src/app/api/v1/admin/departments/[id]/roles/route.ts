import { requireAdminWriteAuth } from "@/lib/auth/context";
import { handle, ok, parseBody } from "@/lib/validation/api";
import { assignDepartmentRole, assignDepartmentRoleSchema } from "@/modules/administration";

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  return handle(async () => {
    const auth = await requireAdminWriteAuth(request);
    const { id } = await context.params;
    const body = await parseBody(request, assignDepartmentRoleSchema);
    return ok(await assignDepartmentRole(auth, id, body), undefined, 201);
  });
}
