"use client";

import Link from "next/link";
import { useState } from "react";
import { Button } from "@/components/ui/button";

export function PricingActions({
  planId,
  planKey,
  authenticated,
  paymentsEnabled,
}: {
  planId: string;
  planKey: string;
  authenticated: boolean;
  paymentsEnabled: boolean;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function checkout() {
    setBusy(true);
    setError("");
    try {
      const response = await fetch("/api/v1/subscriptions/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ planId }),
      });
      const result = await response.json();
      if (!response.ok || !result.success) {
        setError(result.error?.message ?? "Could not start checkout.");
        return;
      }
      window.location.assign(result.data.checkoutUrl);
    } catch {
      setError("Could not connect to the billing service. Try again.");
    } finally {
      setBusy(false);
    }
  }

  if (planKey === "FREE") {
    return (
      <Link href={authenticated ? "/billing" : "/register"} className="mt-6 block">
        <Button className="w-full" variant="secondary">{authenticated ? "Manage plan" : "Create a free account"}</Button>
      </Link>
    );
  }
  if (!authenticated) {
    return (
      <Link href="/login?callbackUrl=%2Fpricing" className="mt-6 block">
        <Button className="w-full" variant="primary">Sign in to upgrade</Button>
      </Link>
    );
  }
  return (
    <div className="mt-6">
      {paymentsEnabled ? (
        <Button className="w-full" variant="primary" disabled={busy} onClick={checkout}>
          {busy ? "Starting secure checkout..." : "Upgrade to Premium"}
        </Button>
      ) : (
        <Button className="w-full" variant="primary" disabled>Payments unavailable</Button>
      )}
      {!paymentsEnabled ? <p className="mt-2 text-center text-xs text-ink-500">Online payments are not enabled.</p> : null}
      {error ? <p role="alert" className="mt-2 text-sm text-red-700">{error}</p> : null}
      <Link href="/billing" className="mt-3 block text-center text-sm text-brand-700 hover:underline">View billing history</Link>
    </div>
  );
}
