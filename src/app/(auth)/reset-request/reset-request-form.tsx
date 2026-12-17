"use client";

import { useState } from "react";
import Link from "next/link";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input, Label } from "@/components/ui/input";

export function ResetRequestForm() {
  const [pending, setPending] = useState(false);
  const [token, setToken] = useState<string | null>(null);

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPending(true);
    const body = { email: String(new FormData(event.currentTarget).get("email") ?? "") };
    const response = await fetch("/api/v1/auth/reset-request", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    const payload = (await response.json()) as { success?: boolean; data?: { devResetToken?: string | null }; error?: { message?: string } };
    setPending(false);
    if (!response.ok) {
      toast.error(payload.error?.message ?? "Request failed");
      return;
    }
    toast.success("Reset link created");
    if (payload.data?.devResetToken) setToken(payload.data.devResetToken);
  }

  return (
    <>
      <h1 className="text-2xl font-bold text-ink-950">Reset your password</h1>
      <p className="mt-1 text-sm text-ink-600">We will create a single-use reset link for your account.</p>
      <form onSubmit={onSubmit} className="mt-6 space-y-4">
        <label className="block"><Label htmlFor="email">Email</Label><Input id="email" name="email" type="email" required className="mt-1" /></label>
        <Button type="submit" className="w-full" disabled={pending}>{pending ? "Creating link…" : "Create reset link"}</Button>
      </form>
      {token ? <Link href={`/reset-confirm?token=${encodeURIComponent(token)}`} className="mt-4 inline-block text-sm font-semibold text-brand-700 underline">Continue to reset password →</Link> : null}
      <p className="mt-5 text-sm"><Link href="/login" className="text-brand-700 hover:underline">← Back to sign in</Link></p>
    </>
  );
}
