import { requireAdminWriteAuth } from "@/lib/auth/context";
import { handle, ok, parseBody } from "@/lib/validation/api";
import { assignUniversityAdmin, assignUniversityAdminSchema } from "@/modules/administration";

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  return handle(async () => {
    const auth = await requireAdminWriteAuth(request);
    const { id } = await context.params;
    const body = await parseBody(request, assignUniversityAdminSchema);
    return ok(await assignUniversityAdmin(auth, id, body), undefined, 201);
  });
}
