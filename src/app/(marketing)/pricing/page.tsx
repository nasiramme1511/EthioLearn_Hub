import { Check, Minus } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { getAuthContext } from "@/lib/auth/context";
import { amountInMajorUnits } from "@/modules/subscriptions/domain/billing";
import { getPlanCatalog } from "@/modules/subscriptions/services/entitlement-service";
import { PricingActions } from "./pricing-actions";

export const metadata = { title: "Plans" };

function formatPrice(priceMinor: number, currency: string) {
  return new Intl.NumberFormat("en", { style: "currency", currency }).format(
    Number(amountInMajorUnits(priceMinor, currency)),
  );
}

export default async function PricingPage() {
  const [plans, auth] = await Promise.all([getPlanCatalog(), getAuthContext()]);
  const paymentsEnabled = process.env.PAYMENTS_ENABLED === "true";
  return (
    <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6 lg:px-8">
      <div className="text-center">
        <h1 className="text-3xl font-bold text-ink-950">Simple freemium plans</h1>
        <p className="mx-auto mt-3 max-w-2xl text-sm text-ink-600">
          Every student gets selected practice exams, limited daily practice and basic progress. Premium unlocks the
          full approved archive and advanced study support.
        </p>
      </div>
      <div className="mt-10 grid gap-5 md:grid-cols-2">
        {plans.map((plan) => (
          <Card key={plan.id} className={plan.key === "PREMIUM" ? "border-brand-300 ring-1 ring-brand-200" : ""}>
            <CardHeader>
              <div className="flex items-center justify-between">
                <CardTitle>{plan.name}</CardTitle>
                {plan.isDefault ? <Badge variant="brand">Default</Badge> : null}
              </div>
              <p className="mt-2 text-3xl font-bold text-ink-950">
                {formatPrice(plan.priceMinor, plan.currency)}
                <span className="ml-1 text-sm font-normal text-ink-600">/{plan.billingPeriod.toLowerCase()}</span>
              </p>
              <p className="mt-2 text-sm text-ink-600">{plan.description}</p>
            </CardHeader>
            <CardContent>
              <ul className="space-y-2">
                {plan.features.map((feature) => (
                  <li key={feature.id} className="flex items-start gap-2 text-sm text-ink-700">
                    {feature.isEnabled && (feature.limitValue === null || feature.limitValue > 0)
                      ? <Check className="mt-0.5 h-4 w-4 shrink-0 text-brand-600" />
                      : <Minus className="mt-0.5 h-4 w-4 shrink-0 text-ink-400" />}
                    <span>
                      {feature.description ?? feature.featureKey}
                      {feature.limitValue !== null && feature.period ? <span className="text-ink-500"> — {feature.limitValue}/{feature.period.toLowerCase()}</span> : null}
                    </span>
                  </li>
                ))}
              </ul>
              <PricingActions
                planId={plan.id}
                planKey={plan.key}
                authenticated={Boolean(auth)}
                paymentsEnabled={paymentsEnabled}
              />
            </CardContent>
          </Card>
        ))}
      </div>
      <p className="mt-8 rounded-lg bg-amber-50 px-4 py-3 text-center text-sm text-amber-900">
        Payment processing is disabled unless the platform operator explicitly configures and enables a verified
        provider. Subscription access is granted only after server-side payment verification.
      </p>
    </div>
  );
}
