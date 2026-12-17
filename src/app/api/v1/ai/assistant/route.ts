import { requireAuth } from "@/lib/auth/context";
import { handle, ok, parseBody } from "@/lib/validation/api";
import { clientKey, rateLimit } from "@/lib/cache/rate-limit";
import { errors } from "@/lib/validation/errors";
import { askStudyAssistant } from "@/modules/ai/services/assistant-service";
import { assistantRequestSchema } from "@/modules/ai/schemas/assistant-schemas";

export async function POST(request: Request) {
  return handle(async () => {
    const auth = await requireAuth();
    const limit = await rateLimit(`ai:${await clientKey(request, auth.userId)}`, 10, 60);
    if (!limit.allowed) throw errors.rateLimited("Too many AI requests. Try again shortly.");
    const body = await parseBody(request, assistantRequestSchema);
    return ok(await askStudyAssistant(auth.userId, body), undefined, 201);
  });
}
