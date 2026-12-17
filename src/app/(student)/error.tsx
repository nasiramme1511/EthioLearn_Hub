"use client";

import Link from "next/link";
import { AlertTriangle, RefreshCw } from "lucide-react";

export default function StudentError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <div
      role="alert"
      className="app-surface mx-auto max-w-lg rounded-3xl p-6 text-center sm:p-8"
    >
      <span className="mx-auto grid h-12 w-12 place-items-center rounded-full app-warning-soft">
        <AlertTriangle className="h-6 w-6" aria-hidden="true" />
      </span>
      <h2 className="mt-4 text-lg font-semibold app-text">Something went wrong</h2>
      <p className="mx-auto mt-1 max-w-sm text-sm app-text-secondary">
        {error.message || "We could not load this page right now. Please try again."}
      </p>
      <div className="mt-5 flex flex-wrap justify-center gap-3">
        <button
          type="button"
          onClick={reset}
          className="app-accent-bg inline-flex items-center gap-2 rounded-full px-4 py-2 text-sm font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--app-accent-ring)]"
        >
          <RefreshCw className="h-4 w-4" aria-hidden="true" />
          Try again
        </button>
        <Link
          href="/dashboard"
          className="inline-flex items-center rounded-full border border-[var(--app-border)] bg-[var(--app-surface-2)] px-4 py-2 text-sm font-semibold app-text transition-colors hover:border-[var(--app-border-strong)] hover:text-[var(--app-accent)]"
        >
          Back to dashboard
        </Link>
      </div>
    </div>
  );
}
