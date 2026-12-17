import { requireAuth } from "@/lib/auth/context";
import { handle, ok } from "@/lib/validation/api";
import { getAdminReport } from "@/modules/administration";

export async function GET() {
  return handle(async () => {
    const auth = await requireAuth();
    return ok(await getAdminReport(auth));
  });
}
