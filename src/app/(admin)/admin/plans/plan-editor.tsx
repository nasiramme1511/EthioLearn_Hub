"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import type { listManagedPlans } from "@/modules/subscriptions/services/plan-admin-service";

type PlanData = Awaited<ReturnType<typeof listManagedPlans>>;
type APIResponse = { success: boolean; error?: { message?: string } };

export function PlanEditor({ plans }: { plans: PlanData }) {
  const router = useRouter();
  const [message, setMessage] = useState("");
  const [busyPlan, setBusyPlan] = useState<string | null>(null);

  async function save(planId: string, formData: FormData) {
    setBusyPlan(planId);
    setMessage("");
    try {
      let features: unknown;
      try {
        features = JSON.parse(String(formData.get("features") ?? "[]"));
      } catch {
        setMessage("Features must be valid JSON.");
        return;
      }
      const response = await fetch(`/api/v1/admin/plans/${planId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: formData.get("name"),
          description: formData.get("description"),
          priceMinor: Number(formData.get("priceMinor")),
          currency: formData.get("currency"),
          billingPeriod: formData.get("billingPeriod"),
          isActive: formData.get("isActive") === "on",
          features,
        }),
      });
      const result = await response.json() as APIResponse;
      if (!response.ok || !result.success) {
        setMessage(result.error?.message ?? "Could not save subscription plan.");
        return;
      }
      setMessage("Subscription plan saved.");
      router.refresh();
    } catch {
      setMessage("Could not save subscription plan.");
    } finally {
      setBusyPlan(null);
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-ink-950">Subscription plans</h1>
        <p className="mt-1 text-sm text-ink-600">Changes are audited and affect new checkouts and current entitlement checks.</p>
      </div>
      {message ? <p role="status" className="rounded-lg bg-brand-50 p-3 text-sm text-brand-900">{message}</p> : null}
      {plans.map((plan) => (
        <Card key={plan.id}>
          <CardHeader><CardTitle>{plan.name} {plan.isDefault ? "(Default Free plan)" : ""}</CardTitle></CardHeader>
          <CardContent>
            <form action={(formData) => save(plan.id, formData)} className="grid gap-4 md:grid-cols-2">
              <label className="grid gap-1 text-sm">Name
                <input name="name" defaultValue={plan.name} required maxLength={80} className="rounded border border-ink-200 px-3 py-2" />
              </label>
              <label className="grid gap-1 text-sm">Description
                <input name="description" defaultValue={plan.description ?? ""} maxLength={500} className="rounded border border-ink-200 px-3 py-2" />
              </label>
              <label className="grid gap-1 text-sm">Price in minor units
                <input name="priceMinor" type="number" min="0" max="100000000" defaultValue={plan.priceMinor} className="rounded border border-ink-200 px-3 py-2" />
              </label>
              <label className="grid gap-1 text-sm">Currency
                <input name="currency" defaultValue={plan.currency} maxLength={3} className="rounded border border-ink-200 px-3 py-2 uppercase" />
              </label>
              <label className="grid gap-1 text-sm">Billing period
                <select name="billingPeriod" defaultValue={plan.billingPeriod} className="rounded border border-ink-200 px-3 py-2">
                  <option value="MONTHLY">Monthly</option>
                  <option value="YEARLY">Yearly</option>
                  <option value="LIFETIME">Lifetime</option>
                </select>
              </label>
              <label className="flex items-center gap-2 text-sm">
                {plan.isDefault ? <input name="isActive" type="hidden" value="on" /> : null}
                <input name="isActive" type="checkbox" defaultChecked={plan.isActive} disabled={plan.isDefault} />
                Available for new subscriptions
              </label>
              <label className="grid gap-1 text-sm md:col-span-2">Feature entitlements (JSON array)
                <textarea
                  name="features"
                  defaultValue={JSON.stringify(plan.features.map(({ featureKey, limitValue, period, isEnabled, description }) => ({
                    featureKey, limitValue, period, isEnabled, description,
                  })), null, 2)}
                  rows={12}
                  spellCheck={false}
                  className="rounded border border-ink-200 px-3 py-2 font-mono text-xs"
                />
              </label>
              <div className="md:col-span-2">
                <Button type="submit" disabled={busyPlan !== null}>
                  {busyPlan === plan.id ? "Saving..." : "Save plan"}
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      ))}
    </div>
  );
}
