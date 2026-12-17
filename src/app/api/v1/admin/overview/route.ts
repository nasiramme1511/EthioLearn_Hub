import { requireAuth } from "@/lib/auth/context";
import { handle, ok } from "@/lib/validation/api";
import { getAdminOverview } from "@/modules/administration";

export async function GET() {
  return handle(async () => {
    const auth = await requireAuth();
    return ok(await getAdminOverview(auth));
  });
}
