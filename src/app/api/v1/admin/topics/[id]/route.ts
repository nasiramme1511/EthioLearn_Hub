import { requireAdminWriteAuth, requireAuth } from "@/lib/auth/context";
import { handle, ok, parseBody } from "@/lib/validation/api";
import { getTopic, updateTopic, updateTopicSchema } from "@/modules/administration";

export async function GET(_request: Request, context: { params: Promise<{ id: string }> }) {
  return handle(async () => {
    const auth = await requireAuth();
    const { id } = await context.params;
    return ok(await getTopic(auth, id));
  });
}

export async function PATCH(request: Request, context: { params: Promise<{ id: string }> }) {
  return handle(async () => {
    const auth = await requireAdminWriteAuth(request);
    const { id } = await context.params;
    const body = await parseBody(request, updateTopicSchema);
    return ok(await updateTopic(auth, id, body));
  });
}
