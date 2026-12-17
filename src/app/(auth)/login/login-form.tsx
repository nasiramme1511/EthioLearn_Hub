"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { signIn } from "next-auth/react";
import { toast } from "sonner";
import { AlertCircle, CheckCircle2, MailCheck } from "lucide-react";
import { PasswordInput } from "@/components/auth/password-input";
import { Button } from "@/components/ui/button";
import { Input, Label } from "@/components/ui/input";
import { loginSchema } from "@/modules/auth/schemas/account-schemas";

type FieldErrors = { email?: string; password?: string };
type FormError = { title: string; description: string; code?: string };

function mapIssues(issues: { path: PropertyKey[]; message: string }[]): FieldErrors {
  const errors: FieldErrors = {};
  for (const issue of issues) {
    const field = issue.path[0];
    if (field === "email" && !errors.email) errors.email = issue.message;
    if (field === "password" && !errors.password) errors.password = issue.message;
  }
  return errors;
}

function errorForCode(code: string | undefined, email: string): FormError {
  if (code === "email_not_verified") {
    return {
      title: "Email not verified",
      description: "Verify your email address before signing in. Check your inbox or request a new verification link.",
      code,
    };
  }
  if (code === "account_suspended") {
    return {
      title: "Account suspended",
      description: "This account has been suspended. Contact support if you believe this is a mistake.",
      code,
    };
  }
  if (code === "account_locked") {
    return {
      title: "Sign-in temporarily locked",
      description: `Too many failed attempts for ${email}. Try again in a few minutes or reset your password.`,
      code,
    };
  }
  if (code === "rate_limited") {
    return {
      title: "Too many attempts",
      description: "Please wait a few minutes before trying to sign in again.",
      code,
    };
  }
  return {
    title: "Invalid email or password",
    description: "Check your email and password, then try again.",
  };
}

export function LoginForm({ callbackUrl, verified = false }: { callbackUrl: string; verified?: boolean }) {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [errors, setErrors] = useState<FieldErrors>({});
  const [formError, setFormError] = useState<FormError | null>(null);
  const [pending, setPending] = useState(false);

  function clearFieldError(field: keyof FieldErrors) {
    setErrors((current) => (current[field] ? { ...current, [field]: undefined } : current));
    setFormError(null);
  }

  async function onSubmit(event: React.FormEvent) {
    event.preventDefault();
    if (pending) return;

    const parsed = loginSchema.safeParse({ email, password });
    if (!parsed.success) {
      const nextErrors = mapIssues(parsed.error.issues);
      setErrors(nextErrors);
      setFormError(null);
      const firstField = nextErrors.email ? "login-email" : "login-password";
      document.getElementById(firstField)?.focus();
      return;
    }

    setErrors({});
    setFormError(null);
    setPending(true);
    let result;
    try {
      result = await signIn("credentials", {
        email: parsed.data.email,
        password: parsed.data.password,
        redirect: false,
      });
    } catch {
      setPending(false);
      const failure = {
        title: "Sign-in service unavailable",
        description: "The sign-in service could not complete your request. Please try again later.",
      };
      setFormError(failure);
      toast.error(failure.title, { description: failure.description });
      return;
    }
    setPending(false);

    if (!result || result.error) {
      const error = errorForCode((result as { code?: string } | undefined)?.code, parsed.data.email);
      setFormError(error);
      toast.error(error.title, { description: error.description });
      return;
    }

    toast.success("Welcome back");
    router.replace(callbackUrl);
  }

  return (
    <>
      <h1 className="text-2xl font-bold text-ink-950">Sign in</h1>
      <p className="mt-1 text-sm text-ink-600">Continue your exam preparation.</p>

      {verified ? (
        <div
          role="status"
          className="mt-5 flex items-start gap-2 rounded-xl border border-brand-200 bg-brand-50 p-3 text-sm text-ink-800"
        >
          <MailCheck className="mt-0.5 h-4 w-4 shrink-0 text-brand-700" aria-hidden="true" />
          <p>Email verified. Sign in to continue to your dashboard.</p>
        </div>
      ) : null}

      {formError ? (
        <div
          role="alert"
          className="mt-5 flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-900"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <div className="min-w-0">
            <p className="font-semibold">{formError.title}</p>
            <p className="mt-0.5 text-xs leading-relaxed">{formError.description}</p>
            {formError.code === "email_not_verified" ? (
              <Link
                href={`/verify${email ? `?email=${encodeURIComponent(email.trim().toLowerCase())}` : ""}`}
                className="mt-2 inline-flex items-center gap-1 text-xs font-semibold text-brand-700 underline"
              >
                Verify email or request a new link →
              </Link>
            ) : null}
            {formError.code === "account_locked" ? (
              <Link href="/reset-request" className="mt-2 inline-block text-xs font-semibold text-brand-700 underline">
                Reset your password →
              </Link>
            ) : null}
          </div>
        </div>
      ) : null}

      <form onSubmit={onSubmit} className="mt-6 space-y-4" noValidate aria-busy={pending}>
        <div>
          <Label htmlFor="login-email" className="block">
            Email
          </Label>
          <Input
            id="login-email"
            name="email"
            type="email"
            inputMode="email"
            autoComplete="email"
            required
            value={email}
            onChange={(event) => {
              setEmail(event.target.value);
              clearFieldError("email");
            }}
            aria-invalid={Boolean(errors.email)}
            aria-describedby={errors.email ? "login-email-error" : undefined}
            className="mt-1"
          />
          {errors.email ? (
            <p id="login-email-error" role="alert" className="mt-1 text-xs font-medium text-rose-600">
              {errors.email}
            </p>
          ) : null}
        </div>
        <div>
          <Label htmlFor="login-password" className="block">
            Password
          </Label>
          <PasswordInput
            id="login-password"
            name="password"
            autoComplete="current-password"
            required
            value={password}
            onChange={(event) => {
              setPassword(event.target.value);
              clearFieldError("password");
            }}
            aria-invalid={Boolean(errors.password)}
            aria-describedby={errors.password ? "login-password-error" : undefined}
            className="mt-1"
          />
          {errors.password ? (
            <p id="login-password-error" role="alert" className="mt-1 text-xs font-medium text-rose-600">
              {errors.password}
            </p>
          ) : null}
        </div>
        <Button type="submit" className="w-full" disabled={pending}>
          {pending ? "Signing in…" : "Sign in"}
        </Button>
      </form>
      <div className="mt-5 flex items-center justify-between text-sm">
        <Link href="/register" className="text-brand-700 hover:underline">
          Create account
        </Link>
        <Link href="/reset-request" className="text-brand-700 hover:underline">
          Forgot password?
        </Link>
      </div>
      {process.env.NODE_ENV === "development" ? (
        <p className="mt-5 rounded-lg bg-brand-50 p-3 text-xs text-brand-900">
          Sample student: <code>student@ethiolearn.local</code>. Use the password from{" "}
          <code>SEED_DEV_PASSWORD</code> (default: DevPass123!). New accounts must verify their email before signing in.
        </p>
      ) : null}
      {verified ? (
        <p className="mt-4 flex items-center gap-1.5 text-xs text-ink-600">
          <CheckCircle2 className="h-3.5 w-3.5 text-brand-700" aria-hidden="true" />
          Your account is active. Use the email and password you registered with.
        </p>
      ) : null}
    </>
  );
}
