"use client";

import { useState } from "react";
import Link from "next/link";
import { toast } from "sonner";
import { AlertCircle, CheckCircle2, MailCheck } from "lucide-react";
import { PasswordInput } from "@/components/auth/password-input";
import { Button } from "@/components/ui/button";
import { Input, Label } from "@/components/ui/input";
import { registerSchema } from "@/modules/auth/schemas/account-schemas";

type FieldName = "name" | "email" | "password" | "confirmPassword";
type FieldErrors = Partial<Record<FieldName, string>>;

interface RegisterResponse {
  success: boolean;
  data?: { devVerificationToken?: string | null; message?: string };
  error?: {
    code?: string;
    message?: string;
    details?: { fieldErrors?: Partial<Record<FieldName, string[]>> };
  };
}

interface RegistrationResult {
  message: string;
  email: string;
  devVerificationToken: string | null;
}

const FIELD_ORDER: FieldName[] = ["name", "email", "password", "confirmPassword"];
const FIELD_IDS: Record<FieldName, string> = {
  name: "register-name",
  email: "register-email",
  password: "register-password",
  confirmPassword: "register-confirm-password",
};

function mapIssues(issues: { path: PropertyKey[]; message: string }[]): FieldErrors {
  const errors: FieldErrors = {};
  for (const issue of issues) {
    const field = issue.path[0];
    if (
      typeof field === "string" &&
      FIELD_ORDER.includes(field as FieldName) &&
      !errors[field as FieldName]
    ) {
      errors[field as FieldName] = issue.message;
    }
  }
  return errors;
}

function mapFieldErrors(details: unknown): FieldErrors {
  const errors: FieldErrors = {};
  if (!details || typeof details !== "object" || !("fieldErrors" in details)) return errors;
  const fieldErrors = (details as { fieldErrors?: Partial<Record<FieldName, string[]>> }).fieldErrors;
  if (!fieldErrors) return errors;
  for (const field of FIELD_ORDER) {
    const message = fieldErrors[field]?.[0];
    if (message) errors[field] = message;
  }
  return errors;
}

export function RegisterForm() {
  const [values, setValues] = useState({
    name: "",
    email: "",
    password: "",
    confirmPassword: "",
  });
  const [errors, setErrors] = useState<FieldErrors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const [result, setResult] = useState<RegistrationResult | null>(null);

  function updateField(field: FieldName, value: string) {
    setValues((current) => ({ ...current, [field]: value }));
    setErrors((current) => (current[field] ? { ...current, [field]: undefined } : current));
    setFormError(null);
  }

  function focusFirstError(nextErrors: FieldErrors) {
    const first = FIELD_ORDER.find((field) => nextErrors[field]);
    if (first) document.getElementById(FIELD_IDS[first])?.focus();
  }

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;

    const parsed = registerSchema.safeParse(values);
    if (!parsed.success) {
      const nextErrors = mapIssues(parsed.error.issues);
      setErrors(nextErrors);
      setFormError("Please fix the highlighted fields before creating your account.");
      focusFirstError(nextErrors);
      return;
    }

    setErrors({});
    setFormError(null);
    setPending(true);
    try {
      const response = await fetch("/api/v1/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: parsed.data.name,
          email: parsed.data.email,
          password: parsed.data.password,
          confirmPassword: parsed.data.confirmPassword,
        }),
      });
      const payload = (await response.json().catch(() => null)) as RegisterResponse | null;
      if (!response.ok || !payload?.success) {
        const fieldErrors = mapFieldErrors(payload?.error?.details);
        const message = payload?.error?.message ?? "Registration failed. Please try again.";
        if (payload?.error?.code === "CONFLICT") {
          fieldErrors.email = message;
        }
        setErrors(fieldErrors);
        setFormError(message);
        focusFirstError(fieldErrors);
        toast.error("Account not created", { description: message });
        return;
      }

      const next: RegistrationResult = {
        message: payload.data?.message ?? "Account created. Verify your email before signing in.",
        email: parsed.data.email,
        devVerificationToken: payload.data?.devVerificationToken ?? null,
      };
      setResult(next);
      setValues((current) => ({ ...current, password: "", confirmPassword: "" }));
      toast.success("Account created", {
        description: "Verify your email address before signing in.",
      });
    } catch {
      const message = "Unable to complete registration. Check your connection and try again.";
      setFormError(message);
      toast.error("Account not created", { description: message });
    } finally {
      setPending(false);
    }
  }

  if (result) {
    return (
      <>
        <div className="flex items-center gap-2">
          <span className="grid h-9 w-9 place-items-center rounded-full bg-brand-100 text-brand-700">
            <CheckCircle2 className="h-5 w-5" aria-hidden="true" />
          </span>
          <h1 className="text-2xl font-bold text-ink-950">Account created</h1>
        </div>
        <div role="status" aria-live="polite" className="mt-5 space-y-3 text-sm text-ink-700">
          <p>{result.message}</p>
          <div className="rounded-xl border border-brand-200 bg-brand-50 p-3">
            <p className="flex items-start gap-2 font-semibold text-ink-900">
              <MailCheck className="mt-0.5 h-4 w-4 shrink-0 text-brand-700" aria-hidden="true" />
              Email verification is required before signing in
            </p>
            {result.devVerificationToken ? (
              <div className="mt-3 rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
                <p className="font-semibold">Development verification link</p>
                <p className="mt-1">
                  Email delivery is not configured in development, so use this single-use link to
                  verify <span className="font-medium break-all">{result.email}</span>:
                </p>
                <Link
                  href={`/verify?token=${encodeURIComponent(result.devVerificationToken)}`}
                  className="mt-2 inline-flex items-center gap-1 font-semibold text-amber-950 underline"
                >
                  Verify email address →
                </Link>
              </div>
            ) : (
              <p className="mt-1 text-xs text-ink-700">
                We sent a single-use verification link to{" "}
                <span className="font-medium break-all">{result.email}</span>. Open it within 24 hours
                to activate your account. If it does not arrive, you can{" "}
                <Link
                  href={`/verify?email=${encodeURIComponent(result.email)}`}
                  className="font-semibold text-brand-700 underline"
                >
                  request a new link
                </Link>
                .
              </p>
            )}
          </div>
          <p className="text-xs text-ink-600">
            Already verified?{" "}
            <Link href="/login" className="font-semibold text-brand-700 underline">
              Sign in to your dashboard
            </Link>
            .
          </p>
        </div>
        <p className="mt-6 text-sm text-ink-600">
          Need to verify a different account?{" "}
          <Link href="/verify" className="font-semibold text-brand-700 hover:underline">
            Enter a verification token
          </Link>
        </p>
      </>
    );
  }

  return (
    <>
      <h1 className="text-2xl font-bold text-ink-950">Create your account</h1>
      <p className="mt-1 text-sm text-ink-600">
        Free access includes selected exams and limited daily practice.
      </p>

      {formError ? (
        <div
          role="alert"
          className="mt-5 flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-900"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <p>{formError}</p>
        </div>
      ) : null}

      <form onSubmit={onSubmit} className="mt-6 space-y-4" noValidate aria-busy={pending}>
        <div>
          <Label htmlFor="register-name">Full name</Label>
          <Input
            id="register-name"
            name="name"
            autoComplete="name"
            required
            minLength={2}
            maxLength={80}
            value={values.name}
            onChange={(event) => updateField("name", event.target.value)}
            aria-invalid={Boolean(errors.name)}
            aria-describedby={errors.name ? "register-name-error" : undefined}
            className="mt-1"
          />
          {errors.name ? (
            <p id="register-name-error" role="alert" className="mt-1 text-xs font-medium text-rose-600">
              {errors.name}
            </p>
          ) : null}
        </div>

        <div>
          <Label htmlFor="register-email">Email</Label>
          <Input
            id="register-email"
            name="email"
            type="email"
            inputMode="email"
            autoComplete="email"
            required
            value={values.email}
            onChange={(event) => updateField("email", event.target.value)}
            aria-invalid={Boolean(errors.email)}
            aria-describedby={errors.email ? "register-email-error" : undefined}
            className="mt-1"
          />
          {errors.email ? (
            <p id="register-email-error" role="alert" className="mt-1 text-xs font-medium text-rose-600">
              {errors.email}
            </p>
          ) : null}
        </div>

        <div>
          <Label htmlFor="register-password">Password</Label>
          <PasswordInput
            id="register-password"
            name="password"
            autoComplete="new-password"
            required
            minLength={8}
            maxLength={200}
            value={values.password}
            onChange={(event) => updateField("password", event.target.value)}
            aria-invalid={Boolean(errors.password)}
            aria-describedby={errors.password ? "register-password-error" : "register-password-hint"}
            className="mt-1"
          />
          {errors.password ? (
            <p id="register-password-error" role="alert" className="mt-1 text-xs font-medium text-rose-600">
              {errors.password}
            </p>
          ) : (
            <p id="register-password-hint" className="mt-1 text-xs text-ink-500">
              Use 8–200 characters.
            </p>
          )}
        </div>

        <div>
          <Label htmlFor="register-confirm-password">Confirm password</Label>
          <PasswordInput
            id="register-confirm-password"
            name="confirmPassword"
            autoComplete="new-password"
            required
            value={values.confirmPassword}
            onChange={(event) => updateField("confirmPassword", event.target.value)}
            aria-invalid={Boolean(errors.confirmPassword)}
            aria-describedby={errors.confirmPassword ? "register-confirm-password-error" : undefined}
            className="mt-1"
          />
          {errors.confirmPassword ? (
            <p
              id="register-confirm-password-error"
              role="alert"
              className="mt-1 text-xs font-medium text-rose-600"
            >
              {errors.confirmPassword}
            </p>
          ) : null}
        </div>

        <Button type="submit" className="w-full" disabled={pending}>
          {pending ? "Creating account…" : "Create account"}
        </Button>
      </form>

      <p className="mt-5 text-sm text-ink-600">
        Already registered?{" "}
        <Link href="/login" className="font-semibold text-brand-700 hover:underline">
          Sign in
        </Link>
      </p>
      <p className="mt-2 text-sm text-ink-600">
        Need to verify an existing account?{" "}
        <Link href="/verify" className="font-semibold text-brand-700 hover:underline">
          Verify email or request a new link
        </Link>
      </p>
    </>
  );
}
