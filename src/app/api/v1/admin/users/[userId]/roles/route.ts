import { z } from "zod";
import { requireAdminWriteAuth } from "@/lib/auth/context";
import { handle, ok, parseBody } from "@/lib/validation/api";
import { assignAdminUserRole, assignUserRoleSchema, revokeAdminUserRole } from "@/modules/administration";

const revokeSchema = z.object({ userRoleId: z.string().uuid() });

export async function POST(request: Request, context: { params: Promise<{ userId: string }> }) {
  return handle(async () => {
    const auth = await requireAdminWriteAuth(request);
    const { userId } = await context.params;
    const body = await parseBody(request, assignUserRoleSchema);
    return ok(await assignAdminUserRole(auth, userId, body), undefined, 201);
  });
}

export async function DELETE(request: Request) {
  return handle(async () => {
    const auth = await requireAdminWriteAuth(request);
    const body = await parseBody(request, revokeSchema);
    return ok(await revokeAdminUserRole(auth, body.userRoleId));
  });
}
