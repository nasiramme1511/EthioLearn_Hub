import { requireAuth } from "@/lib/auth/context";
import { handle, ok } from "@/lib/validation/api";
import { getEntitlements } from "@/modules/subscriptions/services/entitlement-service";

export async function GET() {
  return handle(async () => {
    const auth = await requireAuth();
    return ok(await getEntitlements(auth.userId));
  });
}
