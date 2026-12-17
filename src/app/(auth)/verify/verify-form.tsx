"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { AlertCircle, CheckCircle2, MailCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input, Label } from "@/components/ui/input";

export function VerifyForm({
  initialToken,
  initialEmail = "",
}: {
  initialToken: string;
  initialEmail?: string;
}) {
  const router = useRouter();
  const [token, setToken] = useState(initialToken);
  const [email, setEmail] = useState(initialEmail);
  const [done, setDone] = useState(false);
  const [pending, setPending] = useState(false);
  const [verifyError, setVerifyError] = useState<string | null>(null);
  const [resending, setResending] = useState(false);
  const [resendMessage, setResendMessage] = useState<string | null>(null);
  const [devToken, setDevToken] = useState<string | null>(null);
  const attemptedInitialToken = useRef(false);
  const inFlight = useRef(false);

  const verify = useCallback(async (value: string) => {
    const trimmed = value.trim();
    if (!trimmed) {
      setVerifyError("Enter the verification token from your email.");
      return;
    }
    if (inFlight.current) return;
    inFlight.current = true;
    setPending(true);
    setVerifyError(null);
    try {
      const response = await fetch("/api/v1/auth/verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token: trimmed }),
      });
      const payload = (await response.json().catch(() => null)) as {
        success?: boolean;
        error?: { message?: string };
      } | null;
      if (!response.ok || !payload?.success) {
        const message = payload?.error?.message ?? "Verification failed";
        setVerifyError(message);
        toast.error("Verification failed", { description: message });
        return;
      }
      setDone(true);
      toast.success("Email verified — you can sign in now");
      router.refresh();
    } catch {
      const message = "Unable to verify your email right now. Please try again.";
      setVerifyError(message);
      toast.error("Verification failed", { description: message });
    } finally {
      inFlight.current = false;
      setPending(false);
    }
  }, [router]);

  async function resend(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (resending) return;
    setResending(true);
    setResendMessage(null);
    setDevToken(null);
    try {
      const response = await fetch("/api/v1/auth/verify/resend", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email }),
      });
      const payload = (await response.json().catch(() => null)) as {
        success?: boolean;
        data?: { message?: string; devVerificationToken?: string | null };
        error?: { message?: string };
      } | null;
      if (!response.ok || !payload?.success) {
        const message = payload?.error?.message ?? "Unable to send a verification link";
        setResendMessage(message);
        toast.error(message);
        return;
      }
      const message = payload.data?.message ?? "If the account needs verification, a new link will be sent.";
      setResendMessage(message);
      toast.success(message);
      if (payload.data?.devVerificationToken) setDevToken(payload.data.devVerificationToken);
    } catch {
      const message = "Unable to request a verification link right now. Please try again.";
      setResendMessage(message);
      toast.error(message);
    } finally {
      setResending(false);
    }
  }

  useEffect(() => {
    if (!initialToken || attemptedInitialToken.current) return;
    attemptedInitialToken.current = true;
    void verify(initialToken);
  }, [initialToken, verify]);

  if (done) {
    return (
      <>
        <div className="flex items-center gap-2">
          <span className="grid h-10 w-10 place-items-center rounded-full bg-brand-100 text-brand-700">
            <CheckCircle2 className="h-5 w-5" aria-hidden="true" />
          </span>
          <h1 className="text-2xl font-bold text-ink-950">Email verified</h1>
        </div>
        <div role="status" aria-live="polite" className="mt-4 space-y-3 text-sm text-ink-700">
          <p>
            Your EthioLearn Hub account is active. You can now sign in with your email and password.
          </p>
          <p className="text-xs text-ink-600">
            The verification link was single-use and has now been consumed. If you open the same link
            again, it will be rejected.
          </p>
        </div>
        <Link href="/login" className="mt-6 block">
          <Button className="w-full" size="lg">
            Sign in to your account
          </Button>
        </Link>
        <p className="mt-4 text-center text-sm text-ink-600">
          <Link href="/" className="text-brand-700 hover:underline">
            ← Back to EthioLearn Hub
          </Link>
        </p>
      </>
    );
  }

  return (
    <>
      <h1 className="text-2xl font-bold text-ink-950">Verify your email</h1>
      <p className="mt-1 text-sm text-ink-600">
        Email verification is required before signing in. Enter the verification token from your
        email, or open the verification link directly.
      </p>

      {pending ? (
        <p role="status" className="mt-4 flex items-center gap-2 rounded-xl border border-brand-200 bg-brand-50 p-3 text-xs text-ink-700">
          <MailCheck className="h-4 w-4 shrink-0 text-brand-700" aria-hidden="true" />
          Checking your verification token…
        </p>
      ) : null}

      {verifyError ? (
        <div
          role="alert"
          className="mt-4 flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-900"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <div>
            <p className="font-semibold">Verification failed</p>
            <p className="mt-0.5 text-xs leading-relaxed">{verifyError}</p>
            <p className="mt-1 text-xs leading-relaxed">
              Verification links expire after 24 hours and can only be used once. Request a new link
              below if needed.
            </p>
          </div>
        </div>
      ) : null}

      <form
        onSubmit={(event) => {
          event.preventDefault();
          void verify(token);
        }}
        className="mt-6 space-y-4"
        aria-busy={pending}
      >
        <div>
          <Label htmlFor="verify-token" className="block">
            Verification token
          </Label>
          <Input
            id="verify-token"
            name="token"
            value={token}
            onChange={(event) => {
              setToken(event.target.value);
              setVerifyError(null);
            }}
            placeholder="Paste the token or open the link from your email"
            autoComplete="one-time-code"
            className="mt-1"
            required
          />
        </div>
        <Button type="submit" className="w-full" disabled={pending}>
          {pending ? "Verifying…" : "Verify email"}
        </Button>
      </form>

      <div className="mt-6 border-t border-[#e2ece6] pt-5">
        <h2 className="text-sm font-semibold text-ink-950">Need a new verification link?</h2>
        <p className="mt-1 text-xs text-ink-600">
          If the account is awaiting verification, we will create a fresh single-use link.
        </p>
        <form
          onSubmit={(event) => {
            void resend(event);
          }}
          className="mt-3 space-y-3"
          aria-busy={resending}
        >
          <div>
            <Label htmlFor="resend-email" className="block">
              Email
            </Label>
            <Input
              id="resend-email"
              name="email"
              type="email"
              inputMode="email"
              autoComplete="email"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              className="mt-1"
              required
            />
          </div>
          <Button type="submit" variant="secondary" className="w-full" disabled={resending}>
            {resending ? "Sending…" : "Resend verification link"}
          </Button>
        </form>
        {resendMessage ? (
          <p role="status" className="mt-3 text-xs text-ink-600">
            {resendMessage}
          </p>
        ) : null}
        {devToken ? (
          <div className="mt-3 rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">
            <p className="font-semibold">Development verification link</p>
            <p className="mt-1 text-xs">
              Email delivery is not configured in development, so use this single-use link:
            </p>
            <Link
              href={`/verify?token=${encodeURIComponent(devToken)}`}
              className="mt-2 inline-block font-semibold underline"
            >
              Verify email address →
            </Link>
          </div>
        ) : null}
      </div>
      <p className="mt-5 text-sm text-ink-600">
        <Link href="/login" className="text-brand-700 hover:underline">
          ← Back to sign in
        </Link>
      </p>
    </>
  );
}
