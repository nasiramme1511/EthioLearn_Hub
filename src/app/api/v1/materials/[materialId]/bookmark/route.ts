import { requireAuth } from "@/lib/auth/context";
import { enforceRateLimit } from "@/lib/cache/rate-limit";
import { handle, ok } from "@/lib/validation/api";
import { toggleMaterialBookmark } from "@/modules/learning";

export async function POST(request: Request, context: { params: Promise<{ materialId: string }> }) {
  return handle(async () => {
    const auth = await requireAuth();
    await enforceRateLimit(request, "material-bookmark", auth.userId, 30, 60);
    const { materialId } = await context.params;
    return ok(await toggleMaterialBookmark(auth.userId, materialId));
  });
}
