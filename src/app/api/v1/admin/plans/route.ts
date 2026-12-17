import { requireAuth } from "@/lib/auth/context";
import { handle, ok } from "@/lib/validation/api";
import { listManagedPlans } from "@/modules/subscriptions/services/plan-admin-service";

export async function GET() {
  return handle(async () => {
    const auth = await requireAuth();
    return ok(await listManagedPlans(auth));
  });
}
