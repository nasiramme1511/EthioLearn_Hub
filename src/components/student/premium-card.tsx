import Link from "next/link";
import { ArrowRight, Check, Crown, Sparkles } from "lucide-react";

const premiumBenefits = [
  "Full approved examination archive",
  "Advanced score trends and weak-topic analysis",
  "Premium study materials and detailed explanations",
  "Higher daily practice allowance and AI study support",
] as const;

export function PremiumPlanCard({
  planName,
  isPremium,
  practiceRemaining,
  practiceLimit,
}: {
  planName: string;
  isPremium: boolean;
  practiceRemaining: number | null;
  practiceLimit: number | null;
}) {
  if (isPremium) {
    return (
      <section
        aria-label="Subscription plan"
        className="app-surface flex flex-col gap-4 rounded-3xl p-5 sm:flex-row sm:items-center sm:justify-between sm:p-6"
      >
        <div className="flex items-start gap-3">
          <span className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl app-pill-accent">
            <Crown className="h-5 w-5" aria-hidden="true" />
          </span>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-base font-semibold app-text">{planName} plan active</h2>
              <span className="rounded-full px-2.5 py-0.5 text-[11px] font-semibold app-pill-success">
                Premium
              </span>
            </div>
            <p className="mt-1 text-xs app-text-secondary">
              You have access to included premium exams, analytics, materials and study features.
              {practiceLimit !== null && practiceRemaining !== null
                ? ` ${practiceRemaining} of ${practiceLimit} daily practice questions remaining.`
                : ""}
            </p>
          </div>
        </div>
        <Link
          href="/billing"
          className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-full border border-[var(--app-border)] bg-[var(--app-surface-2)] px-4 py-2 text-xs font-semibold app-text transition-colors hover:border-[var(--app-border-strong)] hover:text-[var(--app-accent)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--app-accent-ring)]"
        >
          Manage subscription <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
        </Link>
      </section>
    );
  }

  return (
    <section
      aria-label="Upgrade to Premium"
      className="app-surface relative overflow-hidden rounded-3xl p-5 sm:p-6"
    >
      <div
        className="pointer-events-none absolute -right-12 -top-16 h-48 w-48 rounded-full bg-[var(--app-accent-soft)] blur-2xl"
        aria-hidden="true"
      />
      <div className="relative flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
        <div className="max-w-2xl">
          <div className="flex items-center gap-2">
            <span className="grid h-9 w-9 place-items-center rounded-full app-pill-accent">
              <Sparkles className="h-4 w-4" aria-hidden="true" />
            </span>
            <p className="text-[11px] font-semibold uppercase tracking-[0.16em] app-accent">
              {planName} plan
            </p>
          </div>
          <h2 className="mt-3 text-lg font-semibold app-text sm:text-xl">
            Unlock more of your exam preparation
          </h2>
          <p className="mt-1 text-sm app-text-secondary">
            You are on the {planName} plan
            {practiceLimit !== null && practiceRemaining !== null
              ? ` with ${practiceRemaining} of ${practiceLimit} daily practice questions remaining`
              : ""}
            . Upgrade to Premium for the complete archive and deeper progress insights.
          </p>
          <ul className="mt-4 grid gap-2 text-xs app-text-secondary sm:grid-cols-2">
            {premiumBenefits.map((benefit) => (
              <li key={benefit} className="flex items-start gap-2">
                <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 app-success" aria-hidden="true" />
                {benefit}
              </li>
            ))}
          </ul>
        </div>
        <div className="flex shrink-0 flex-wrap gap-2">
          <Link
            href="/pricing"
            className="app-accent-bg inline-flex items-center justify-center gap-1.5 rounded-full px-4 py-2.5 text-sm font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--app-accent-ring)]"
          >
            Explore Premium <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
          <Link
            href="/billing"
            className="inline-flex items-center justify-center rounded-full border border-[var(--app-border)] bg-[var(--app-surface-2)] px-4 py-2.5 text-sm font-semibold app-text transition-colors hover:border-[var(--app-border-strong)]"
          >
            Billing
          </Link>
        </div>
      </div>
    </section>
  );
}
