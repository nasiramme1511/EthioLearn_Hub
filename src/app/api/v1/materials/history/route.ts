import { requireAuth } from "@/lib/auth/context";
import { handle, ok } from "@/lib/validation/api";
import { getDownloadHistory } from "@/modules/learning";

export async function GET() {
  return handle(async () => {
    const auth = await requireAuth();
    return ok(await getDownloadHistory(auth.userId));
  });
}
