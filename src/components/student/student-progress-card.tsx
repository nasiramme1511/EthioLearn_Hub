import Link from "next/link";
import {
  ArrowRight,
  BarChart3,
  CheckCircle2,
  Clock3,
  GraduationCap,
  PlayCircle,
  Sparkles,
} from "lucide-react";
import { formatStudyHours } from "@/modules/analytics/domain/student-dashboard";

interface ProgressCardProps {
  totals: {
    attempts: number;
    completed: number;
    averageScore: number | null;
    questionsAnswered: number;
    totalTimeSpentSeconds: number;
  };
  overallProgress: {
    averagePercent: number;
    trackedItems: number;
  };
  practiceRemaining: number | null;
  planName: string;
  isPremium: boolean;
}

export function StudentProgressCard({
  totals,
  overallProgress,
  practiceRemaining,
  planName,
  isPremium,
}: ProgressCardProps) {
  const hasCompletedExams = totals.completed > 0;
  const progressPercent = Math.min(100, Math.max(0, overallProgress.averagePercent));

  return (
    <section
      aria-label="Your learning progress"
      className="app-surface relative overflow-hidden rounded-3xl p-5 sm:p-6"
    >
      <div
        className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-[var(--app-accent)] to-transparent opacity-70"
        aria-hidden="true"
      />
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="flex items-center gap-2 text-base font-semibold app-text">
              <BarChart3 className="h-4 w-4 app-accent" aria-hidden="true" />
              Your progress
            </h2>
            <span className="rounded-full px-2.5 py-0.5 text-[11px] font-semibold app-pill-accent">
              {planName} plan
            </span>
          </div>
          <p className="mt-1 text-xs app-text-secondary">
            {hasCompletedExams
              ? "A snapshot of your completed exams, study time and tracked learning progress."
              : "Your dashboard will fill with insights after your first completed exam."}
          </p>
        </div>
        <Link
          href="/results"
          className="inline-flex items-center gap-1.5 rounded-full border border-[var(--app-border)] bg-[var(--app-surface-2)] px-3.5 py-2 text-xs font-semibold app-text transition-colors hover:border-[var(--app-border-strong)] hover:text-[var(--app-accent)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--app-accent-ring)]"
        >
          View Progress <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
        </Link>
      </div>

      <dl className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div className="rounded-2xl border border-[var(--app-border)] bg-[var(--app-surface-2)] p-4">
          <dt className="flex items-center gap-1.5 text-[11px] font-medium uppercase tracking-wide app-muted">
            <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
            Average score
          </dt>
          <dd className="mt-2 text-2xl font-bold tracking-tight app-text">
            {totals.averageScore !== null ? `${totals.averageScore.toFixed(1)}%` : "—"}
          </dd>
          <p className="mt-0.5 text-[11px] app-muted">
            {totals.averageScore !== null ? "Across completed exams" : "No submitted exams yet"}
          </p>
        </div>

        <div className="rounded-2xl border border-[var(--app-border)] bg-[var(--app-surface-2)] p-4">
          <dt className="flex items-center gap-1.5 text-[11px] font-medium uppercase tracking-wide app-muted">
            <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
            Completed exams
          </dt>
          <dd className="mt-2 text-2xl font-bold tracking-tight app-text">{totals.completed}</dd>
          <p className="mt-0.5 text-[11px] app-muted">
            {totals.attempts} {totals.attempts === 1 ? "attempt" : "attempts"} started
          </p>
        </div>

        <div className="rounded-2xl border border-[var(--app-border)] bg-[var(--app-surface-2)] p-4">
          <dt className="flex items-center gap-1.5 text-[11px] font-medium uppercase tracking-wide app-muted">
            <Clock3 className="h-3.5 w-3.5" aria-hidden="true" />
            Study hours
          </dt>
          <dd className="mt-2 text-2xl font-bold tracking-tight app-text">
            {formatStudyHours(totals.totalTimeSpentSeconds)}
          </dd>
          <p className="mt-0.5 text-[11px] app-muted">Time in submitted exams</p>
        </div>

        <div className="rounded-2xl border border-[var(--app-border)] bg-[var(--app-surface-2)] p-4">
          <dt className="flex items-center gap-1.5 text-[11px] font-medium uppercase tracking-wide app-muted">
            <GraduationCap className="h-3.5 w-3.5" aria-hidden="true" />
            Learning progress
          </dt>
          <dd className="mt-2 text-2xl font-bold tracking-tight app-text">{progressPercent}%</dd>
          <p className="mt-0.5 text-[11px] app-muted">
            {overallProgress.trackedItems > 0
              ? `${overallProgress.trackedItems} tracked ${overallProgress.trackedItems === 1 ? "item" : "items"}`
              : "No tracked study items yet"}
          </p>
        </div>
      </dl>

      <div className="mt-5">
        <div className="flex items-center justify-between text-xs">
          <span className="font-medium app-text-secondary">Overall learning progress</span>
          <span className="font-semibold app-text">{progressPercent}%</span>
        </div>
        <div
          className="app-progress-track mt-2 h-2.5 overflow-hidden rounded-full"
          role="progressbar"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={progressPercent}
          aria-label="Overall learning progress"
        >
          <div
            className="app-progress-fill h-full rounded-full transition-[width] duration-500"
            style={{ width: `${progressPercent}%` }}
          />
        </div>
        {practiceRemaining !== null ? (
          <p className="mt-2.5 text-[11px] app-muted">
            {practiceRemaining > 0
              ? `${practiceRemaining} practice ${practiceRemaining === 1 ? "question" : "questions"} remaining today on your ${planName} plan.`
              : `Daily practice allowance used on your ${planName} plan.`}
          </p>
        ) : null}
      </div>

      {!hasCompletedExams ? (
        <div className="mt-5 flex flex-col gap-3 rounded-2xl border border-dashed border-[var(--app-border-strong)] bg-[var(--app-surface-2)] p-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-3">
            <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full app-accent-soft">
              <PlayCircle className="h-5 w-5" aria-hidden="true" />
            </span>
            <div>
              <p className="text-sm font-semibold app-text">Ready when you are</p>
              <p className="mt-0.5 text-xs app-text-secondary">
                You haven&apos;t completed an exam yet. Start with a practice exam to see your
                average score and topic insights here.
              </p>
            </div>
          </div>
          <Link
            href="/exams"
            className="app-accent-bg inline-flex shrink-0 items-center justify-center gap-1.5 rounded-full px-4 py-2 text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--app-accent-ring)]"
          >
            Start practicing <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </Link>
        </div>
      ) : null}

      {!isPremium && hasCompletedExams ? (
        <p className="mt-3 text-[11px] app-muted">
          Detailed score trends and weak-topic analysis are part of Premium.
        </p>
      ) : null}
    </section>
  );
}
