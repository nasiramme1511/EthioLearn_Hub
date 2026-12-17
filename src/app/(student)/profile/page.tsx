import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { redirect } from "next/navigation";
import {
  ArrowRight,
  BookOpen,
  CalendarDays,
  CheckCircle2,
  Clock3,
  Crown,
  GraduationCap,
  Mail,
  Settings,
  UserRound,
} from "lucide-react";
import { getAuthContext } from "@/lib/auth/context";
import {
  formatStudyHours,
  initialsFromName,
} from "@/modules/analytics/domain/student-dashboard";
import { getStudentProfilePage } from "@/modules/analytics/services/dashboard-service";

export const metadata: Metadata = {
  title: "Student Profile",
};

function formatMemberSince(value: string) {
  return new Date(value).toLocaleDateString("en-US", {
    month: "long",
    day: "numeric",
    year: "numeric",
    timeZone: "UTC",
  });
}

export default async function ProfilePage() {
  const auth = await getAuthContext();
  if (!auth) redirect(`/login?callbackUrl=${encodeURIComponent("/profile")}`);

  const data = await getStudentProfilePage(auth.userId, auth.name);
  const profile = data.profile;
  const displayName = profile?.name ?? auth.name ?? "Student";
  const initials = initialsFromName(displayName, auth.email);
  const avatarUrl = profile?.avatarUrl ?? null;
  const academicUnit =
    profile?.enrollment?.departmentName ??
    profile?.university?.name ??
    null;

  return (
    <div className="space-y-6">
      <div>
        <Link
          href="/dashboard"
          className="inline-flex items-center gap-1.5 text-sm font-medium app-text-secondary transition-colors hover:text-[var(--app-accent)]"
        >
          <ArrowRight className="h-4 w-4 rotate-180" aria-hidden="true" />
          Back to dashboard
        </Link>
      </div>

      <section className="app-surface rounded-3xl p-5 sm:p-6" aria-label="Profile details">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex items-center gap-4">
            <span className="relative grid h-16 w-16 shrink-0 place-items-center overflow-hidden rounded-full bg-gradient-to-br from-[#5ea0ff] to-[#2b6fe6] text-xl font-bold text-white ring-4 ring-[var(--app-accent-soft)]">
              {avatarUrl ? (
                <Image
                  src={avatarUrl}
                  alt=""
                  width={64}
                  height={64}
                  unoptimized
                  className="h-full w-full object-cover"
                />
              ) : (
                <span aria-hidden="true">{initials}</span>
              )}
            </span>
            <div className="min-w-0">
              <h1 className="text-2xl font-bold tracking-tight app-text">{displayName}</h1>
              <p className="mt-1 flex items-center gap-1.5 text-sm app-text-secondary">
                <Mail className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span className="truncate">{profile?.email ?? auth.email}</span>
              </p>
              <div className="mt-2 flex flex-wrap items-center gap-2">
                <span className="rounded-full px-2.5 py-0.5 text-[11px] font-semibold app-pill-accent">
                  {data.planName} plan
                </span>
                {academicUnit ? (
                  <span className="rounded-full px-2.5 py-0.5 text-[11px] font-semibold app-pill">
                    {academicUnit}
                  </span>
                ) : null}
              </div>
            </div>
          </div>
          <Link
            href="/settings"
            className="inline-flex items-center gap-1.5 rounded-full border border-[var(--app-border)] bg-[var(--app-surface-2)] px-3.5 py-2 text-xs font-semibold app-text transition-colors hover:border-[var(--app-border-strong)] hover:text-[var(--app-accent)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--app-accent-ring)]"
          >
            <Settings className="h-3.5 w-3.5" aria-hidden="true" />
            Account settings
          </Link>
        </div>

        <dl className="mt-6 grid gap-3 border-t border-[var(--app-border)] pt-5 text-sm sm:grid-cols-2 lg:grid-cols-3">
          <div className="rounded-2xl border border-[var(--app-border)] bg-[var(--app-surface-2)] p-4">
            <dt className="flex items-center gap-1.5 text-[11px] font-medium uppercase tracking-wide app-muted">
              <CalendarDays className="h-3.5 w-3.5" aria-hidden="true" />
              Member since
            </dt>
            <dd className="mt-1.5 font-medium app-text">
              {profile ? formatMemberSince(profile.createdAt) : "—"}
            </dd>
          </div>
          <div className="rounded-2xl border border-[var(--app-border)] bg-[var(--app-surface-2)] p-4">
            <dt className="flex items-center gap-1.5 text-[11px] font-medium uppercase tracking-wide app-muted">
              <GraduationCap className="h-3.5 w-3.5" aria-hidden="true" />
              University
            </dt>
            <dd className="mt-1.5 font-medium app-text">
              {profile?.university?.name ?? "Not specified"}
            </dd>
          </div>
          <div className="rounded-2xl border border-[var(--app-border)] bg-[var(--app-surface-2)] p-4">
            <dt className="flex items-center gap-1.5 text-[11px] font-medium uppercase tracking-wide app-muted">
              <UserRound className="h-3.5 w-3.5" aria-hidden="true" />
              Student ID
            </dt>
            <dd className="mt-1.5 font-medium app-text">
              {profile?.enrollment?.studentId ?? profile?.profile?.studentId ?? "Not specified"}
            </dd>
          </div>
        </dl>
      </section>

      <section className="grid grid-cols-1 gap-3 sm:grid-cols-3" aria-label="Study statistics">
        <div className="app-surface rounded-2xl p-4 text-center">
          <p className="text-xl font-bold app-accent">{formatStudyHours(data.totals.totalTimeSpentSeconds)}</p>
          <p className="mt-1 inline-flex items-center gap-1 text-xs app-muted">
            <Clock3 className="h-3 w-3" aria-hidden="true" />
            Study Hours
          </p>
        </div>
        <div className="app-surface rounded-2xl p-4 text-center">
          <p className="text-xl font-bold app-text">{data.totals.completed}</p>
          <p className="mt-1 inline-flex items-center gap-1 text-xs app-muted">
            <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
            Exams Done
          </p>
        </div>
        <div className="app-surface rounded-2xl p-4 text-center">
          <p className="text-xl font-bold app-accent">
            {data.totals.averageScore !== null ? `${data.totals.averageScore.toFixed(1)}%` : "—"}
          </p>
          <p className="mt-1 text-xs app-muted">Avg Score</p>
        </div>
      </section>

      {data.totals.completed === 0 ? (
        <div className="app-surface rounded-2xl border-dashed p-5 text-center">
          <p className="text-sm font-semibold app-text">No completed exams yet</p>
          <p className="mx-auto mt-1 max-w-md text-xs app-text-secondary">
            Complete a practice or timed exam to start tracking your average score and study
            progress.
          </p>
          <Link
            href="/exams"
            className="app-accent-bg mt-3 inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-semibold"
          >
            Find an exam <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </Link>
        </div>
      ) : null}

      <section className="grid grid-cols-1 gap-3 md:grid-cols-2" aria-label="Quick links">
        <Link
          href="/results"
          className="app-surface app-surface-hover group flex items-center gap-4 rounded-2xl p-4"
        >
          <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full app-accent-soft">
            <CheckCircle2 className="h-5 w-5" aria-hidden="true" />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block text-sm font-semibold app-text">Progress &amp; results</span>
            <span className="mt-0.5 block text-xs app-text-secondary">
              Review attempted exams, scores and topic breakdowns.
            </span>
          </span>
          <ArrowRight className="h-4 w-4 app-muted transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
        </Link>
        <Link
          href="/materials"
          className="app-surface app-surface-hover group flex items-center gap-4 rounded-2xl p-4"
        >
          <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full app-accent-soft">
            <BookOpen className="h-5 w-5" aria-hidden="true" />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block text-sm font-semibold app-text">Study materials</span>
            <span className="mt-0.5 block text-xs app-text-secondary">
              Browse published textbooks, notes and PDF resources.
            </span>
          </span>
          <ArrowRight className="h-4 w-4 app-muted transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
        </Link>
        <Link
          href="/billing"
          className="app-surface app-surface-hover group flex items-center gap-4 rounded-2xl p-4"
        >
          <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full app-accent-soft">
            <Crown className="h-5 w-5" aria-hidden="true" />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block text-sm font-semibold app-text">Billing &amp; subscription</span>
            <span className="mt-0.5 block text-xs app-text-secondary">
              View your {data.planName} plan and billing history.
            </span>
          </span>
          <ArrowRight className="h-4 w-4 app-muted transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
        </Link>
        <Link
          href="/settings"
          className="app-surface app-surface-hover group flex items-center gap-4 rounded-2xl p-4"
        >
          <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full app-accent-soft">
            <Settings className="h-5 w-5" aria-hidden="true" />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block text-sm font-semibold app-text">Settings</span>
            <span className="mt-0.5 block text-xs app-text-secondary">
              Switch theme, manage account access and sign out.
            </span>
          </span>
          <ArrowRight className="h-4 w-4 app-muted transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
        </Link>
      </section>
    </div>
  );
}
