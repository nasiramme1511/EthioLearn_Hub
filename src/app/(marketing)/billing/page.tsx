import { redirect } from "next/navigation";
import { getAuthContext } from "@/lib/auth/context";
import { getPlanCatalog } from "@/modules/subscriptions/services/entitlement-service";
import { getBillingHistory } from "@/modules/subscriptions/services/billing-service";
import { BillingClient } from "./billing-client";

export const metadata = { title: "Billing and subscriptions" };

export default async function BillingPage() {
  const auth = await getAuthContext();
  if (!auth) redirect(`/login?callbackUrl=${encodeURIComponent("/billing")}`);
  const [billing, plans] = await Promise.all([
    getBillingHistory(auth.userId),
    getPlanCatalog(),
  ]);
  return (
    <BillingClient
      billing={billing}
      plans={plans}
      paymentsEnabled={process.env.PAYMENTS_ENABLED === "true"}
    />
  );
}
