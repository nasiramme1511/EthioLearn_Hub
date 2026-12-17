import { requireAuth } from "@/lib/auth/context";
import { handle, ok } from "@/lib/validation/api";
import { getBillingHistory } from "@/modules/subscriptions/services/billing-service";

export async function GET() {
  return handle(async () => {
    const auth = await requireAuth();
    return ok(await getBillingHistory(auth.userId));
  });
}
