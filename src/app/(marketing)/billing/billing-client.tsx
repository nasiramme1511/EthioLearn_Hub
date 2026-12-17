"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import type { getPlanCatalog } from "@/modules/subscriptions/services/entitlement-service";
import type { getBillingHistory } from "@/modules/subscriptions/services/billing-service";

type BillingData = Awaited<ReturnType<typeof getBillingHistory>>;
type PlanData = Awaited<ReturnType<typeof getPlanCatalog>>;
type APIResponse<T> = { success: boolean; data?: T; error?: { message?: string } };

function formatPrice(amountMinor: number, currency: string) {
  const fractionDigits = new Intl.NumberFormat("en", {
    style: "currency",
    currency,
  }).resolvedOptions().maximumFractionDigits ?? 2;
  return new Intl.NumberFormat("en", {
    style: "currency",
    currency,
    maximumFractionDigits: fractionDigits,
  }).format(amountMinor / 10 ** fractionDigits);
}

function formatDate(value: Date | string | null) {
  return value ? new Date(value).toLocaleDateString() : "No expiry";
}

export function BillingClient({
  billing,
  plans,
  paymentsEnabled,
}: {
  billing: BillingData;
  plans: PlanData;
  paymentsEnabled: boolean;
}) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [verifyingReference, setVerifyingReference] = useState<string | null>(null);
  const [message, setMessage] = useState("");

  useEffect(() => {
    const reference = new URLSearchParams(window.location.search).get("payment");
    if (!reference) return;
    let active = true;
    void fetch("/api/v1/subscriptions/verify", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ reference }),
    })
      .then(async (response) => {
        const result = await response.json() as APIResponse<{ status: string }>;
        if (!active) return;
        setMessage(
          result.success && result.data?.status === "VERIFIED"
            ? "Payment verified. Your subscription is active."
            : result.success
              ? "Payment is still being verified. This page will show the updated status shortly."
              : result.error?.message ?? "Payment status could not be verified.",
        );
        router.refresh();
      })
      .catch(() => {
        if (active) setMessage("Payment status could not be checked. Try again from your billing history.");
      })
      .finally(() => {
        window.history.replaceState(null, "", "/billing");
      });
    return () => {
      active = false;
    };
  }, [router]);

  async function checkout(planId: string) {
    setBusy(true);
    setMessage("");
    try {
      const response = await fetch("/api/v1/subscriptions/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ planId }),
      });
      const result = await response.json() as APIResponse<{ checkoutUrl: string }>;
      if (!response.ok || !result.success || !result.data) {
        setMessage(result.error?.message ?? "Could not start checkout.");
        return;
      }
      window.location.assign(result.data.checkoutUrl);
    } catch {
      setMessage("Could not connect to billing. Try again.");
    } finally {
      setBusy(false);
    }
  }

  async function cancel(subscriptionId: string) {
    setBusy(true);
    setMessage("");
    try {
      const response = await fetch("/api/v1/subscriptions/cancel", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ subscriptionId }),
      });
      const result = await response.json() as APIResponse<unknown>;
      if (!response.ok || !result.success) {
        setMessage(result.error?.message ?? "Could not update your subscription.");
        return;
      }
      setMessage("Your current subscription will end at its scheduled expiry.");
      router.refresh();
    } catch {
      setMessage("Could not connect to billing. Try again.");
    } finally {
      setBusy(false);
    }
  }

  async function verify(reference: string) {
    setVerifyingReference(reference);
    setMessage("");
    try {
      const response = await fetch("/api/v1/subscriptions/verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reference }),
      });
      const result = await response.json() as APIResponse<{ status: string }>;
      if (!response.ok || !result.success || !result.data) {
        setMessage(result.error?.message ?? "Payment status could not be verified.");
        return;
      }
      setMessage(result.data.status === "VERIFIED"
        ? "Payment verified. Your subscription is active."
        : result.data.status === "PENDING"
          ? "Payment is still pending with the provider."
          : "The provider did not report a successful payment.");
      router.refresh();
    } catch {
      setMessage("Could not connect to payment verification. Try again.");
    } finally {
      setVerifyingReference(null);
    }
  }

  const now = new Date();
  const activeSubscription = billing.subscriptions.find((subscription) =>
    (subscription.status === "ACTIVE" || subscription.status === "TRIALING") &&
    new Date(subscription.startsAt) <= now &&
    (!subscription.endsAt || new Date(subscription.endsAt) > new Date()),
  );
  const upcomingSubscription = billing.subscriptions.find((subscription) =>
    (subscription.status === "ACTIVE" || subscription.status === "TRIALING") &&
    new Date(subscription.startsAt) > now,
  );

  return (
    <main className="mx-auto max-w-5xl px-4 py-10 sm:px-6 lg:px-8">
      <div className="mb-8 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-3xl font-bold text-ink-950">Billing and subscriptions</h1>
          <p className="mt-2 text-sm text-ink-600">Manage your plan and review verified payment history.</p>
        </div>
        <Link href="/pricing" className="text-sm font-medium text-brand-700 hover:underline">Compare plans</Link>
      </div>
      {message ? <p role="status" className="mb-5 rounded-lg bg-brand-50 p-3 text-sm text-brand-900">{message}</p> : null}
      <Card>
        <CardHeader><CardTitle>Current subscription</CardTitle></CardHeader>
        <CardContent>
          {activeSubscription ? (
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <p className="font-semibold text-ink-950">{activeSubscription.plan.name}</p>
                <p className="mt-1 text-sm text-ink-600">
                  {activeSubscription.status.toLowerCase()} · expires {formatDate(activeSubscription.endsAt)}
                </p>
                {activeSubscription.canceledAt ? <p className="mt-1 text-sm text-amber-800">Set to end at expiry.</p> : null}
              </div>
              {activeSubscription.endsAt && !activeSubscription.canceledAt ? (
                <Button variant="secondary" disabled={busy} onClick={() => cancel(activeSubscription.id)}>
                  End at expiry
                </Button>
              ) : null}
            </div>
          ) : (
            <p className="text-sm text-ink-600">You are using the Free plan. Premium entitlements become active only after server-side payment verification.</p>
          )}
          {upcomingSubscription ? (
            <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-ink-100 pt-4">
              <p className="text-sm text-ink-700">
                {upcomingSubscription.plan.name} is scheduled to start {formatDate(upcomingSubscription.startsAt)}.
              </p>
              <Button variant="secondary" disabled={busy} onClick={() => cancel(upcomingSubscription.id)}>
                Cancel scheduled plan
              </Button>
            </div>
          ) : null}
        </CardContent>
      </Card>

      <Card className="mt-6">
        <CardHeader><CardTitle>Available upgrades</CardTitle></CardHeader>
        <CardContent className="space-y-4">
          {plans.filter((plan) => !plan.isDefault && plan.priceMinor > 0).map((plan) => (
            <div key={plan.id} className="flex flex-wrap items-center justify-between gap-4 border-b border-ink-100 pb-4 last:border-0 last:pb-0">
              <div>
                <p className="font-semibold text-ink-950">{plan.name}</p>
                <p className="text-sm text-ink-600">{formatPrice(plan.priceMinor, plan.currency)} / {plan.billingPeriod.toLowerCase()}</p>
              </div>
              {paymentsEnabled ? (
                <Button disabled={busy} onClick={() => checkout(plan.id)}>Upgrade securely</Button>
              ) : (
                <Button disabled>Payments unavailable</Button>
              )}
            </div>
          ))}
          {!paymentsEnabled ? <p className="text-xs text-ink-500">Online payments are disabled by the platform operator.</p> : null}
        </CardContent>
      </Card>

      <Card className="mt-6">
        <CardHeader><CardTitle>Payment history</CardTitle></CardHeader>
        <CardContent>
          {billing.payments.length ? (
            <ul className="divide-y divide-ink-100">
              {billing.payments.map((payment) => (
                <li key={payment.id} className="flex flex-wrap items-center justify-between gap-2 py-3 text-sm">
                  <span>{payment.plan?.name ?? "Subscription"} · {formatDate(payment.createdAt)}</span>
                  <span className="flex flex-wrap items-center gap-3">
                    <span className="font-medium">{formatPrice(payment.amountMinor, payment.currency)} · {payment.status.toLowerCase()}</span>
                    {payment.status === "PENDING" ? (
                      <Button size="sm" variant="secondary" disabled={verifyingReference !== null} onClick={() => verify(payment.providerReference)}>
                        {verifyingReference === payment.providerReference ? "Checking..." : "Verify status"}
                      </Button>
                    ) : null}
                  </span>
                </li>
              ))}
            </ul>
          ) : <p className="text-sm text-ink-600">No payments yet.</p>}
        </CardContent>
      </Card>
    </main>
  );
}
