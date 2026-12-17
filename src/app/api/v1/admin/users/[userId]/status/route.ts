import { requireAdminWriteAuth } from "@/lib/auth/context";
import { handle, ok, parseBody } from "@/lib/validation/api";
import { updateAdminUserStatus, updateUserStatusSchema } from "@/modules/administration";

export async function PATCH(request: Request, context: { params: Promise<{ userId: string }> }) {
  return handle(async () => {
    const auth = await requireAdminWriteAuth(request);
    const { userId } = await context.params;
    const body = await parseBody(request, updateUserStatusSchema);
    return ok(await updateAdminUserStatus(auth, userId, body.status));
  });
}
