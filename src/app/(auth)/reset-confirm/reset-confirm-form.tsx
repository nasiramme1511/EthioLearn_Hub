"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input, Label } from "@/components/ui/input";

export function ResetConfirmForm({ initialToken }: { initialToken: string }) {
  const router = useRouter();
  const [token, setToken] = useState(initialToken);
  const [password, setPassword] = useState("");
  const [pending, setPending] = useState(false);

  async function onSubmit(event: React.FormEvent) {
    event.preventDefault();
    setPending(true);
    const response = await fetch("/api/v1/auth/reset-confirm", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ token, password }),
    });
    const payload = (await response.json()) as { success?: boolean; error?: { message?: string } };
    setPending(false);
    if (!response.ok) {
      toast.error(payload.error?.message ?? "Password reset failed");
      return;
    }
    toast.success("Password updated — sign in again");
    router.push("/login");
  }

  return (
    <>
      <h1 className="text-2xl font-bold text-ink-950">Choose a new password</h1>
      <form onSubmit={onSubmit} className="mt-6 space-y-4">
        <label className="block"><Label htmlFor="token">Reset token</Label><Input id="token" value={token} onChange={(e) => setToken(e.target.value)} required className="mt-1" /></label>
        <label className="block"><Label htmlFor="password">New password</Label><Input id="password" type="password" minLength={8} value={password} onChange={(e) => setPassword(e.target.value)} required className="mt-1" /></label>
        <Button type="submit" className="w-full" disabled={pending}>{pending ? "Updating…" : "Update password"}</Button>
      </form>
    </>
  );
}
