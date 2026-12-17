import { requireAdminWriteAuth, requireAuth } from "@/lib/auth/context";
import { handle, ok, parseBody } from "@/lib/validation/api";
import { getCollege, updateCollege, updateCollegeSchema } from "@/modules/administration";

export async function GET(_request: Request, context: { params: Promise<{ id: string }> }) {
  return handle(async () => {
    const auth = await requireAuth();
    const { id } = await context.params;
    return ok(await getCollege(auth, id));
  });
}

export async function PATCH(request: Request, context: { params: Promise<{ id: string }> }) {
  return handle(async () => {
    const auth = await requireAdminWriteAuth(request);
    const { id } = await context.params;
    const body = await parseBody(request, updateCollegeSchema);
    return ok(await updateCollege(auth, id, body));
  });
}
