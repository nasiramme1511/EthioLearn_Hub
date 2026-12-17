import { handle, ok } from "@/lib/validation/api";
import { getPlanCatalog } from "@/modules/subscriptions/services/entitlement-service";

export async function GET() {
  return handle(async () => ok(await getPlanCatalog()));
}
