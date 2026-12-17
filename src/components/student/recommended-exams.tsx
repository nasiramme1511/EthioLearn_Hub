import Link from "next/link";
import type { ExamMode } from "@/generated/prisma/client";
import {
  ArrowRight,
  BookOpenCheck,
  CalendarClock,
  History,
  PlayCircle,
  Sparkles,
} from "lucide-react";
import type { ExamSummary } from "@/modules/academic/repositories/catalog-repository";
import type { ActiveAttemptSummary } from "@/modules/analytics/domain/dashboard";
import { StudentExamCard } from "./student-exam-card";

interface RecentAttemptSummary {
  id: string;
  examTitle: string;
  courseCode: string;
  mode: ExamMode;
  percentage: number;
  obtainedMarks: number;
  totalMarks: number;
  passed: boolean | null;
  createdAt: string;
}

function formatDate(value: string, withTime = false) {
  return new Date(value).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    ...(withTime ? { hour: "2-digit", minute: "2-digit" } : {}),
    timeZone: "UTC",
  });
}

function SectionHeading({
  id,
  icon,
  title,
  href,
  linkLabel,
}: {
  id: string;
  icon: React.ReactNode;
  title: string;
  href?: string;
  linkLabel?: string;
}) {
  return (
    <div className="mb-4 flex items-center justify-between gap-3">
      <h2 id={id} className="flex items-center gap-2 text-base font-semibold app-text sm:text-lg">
        {icon}
        {title}
      </h2>
      {href && linkLabel ? (
        <Link
          href={href}
          className="inline-flex items-center gap-1 text-xs font-semibold app-accent hover:underline"
        >
          {linkLabel}
          <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
        </Link>
      ) : null}
    </div>
  );
}

export function RecommendedExams({
  recommended,
  recentlyPublished,
  activeAttempts,
  recentlyAttempted,
}: {
  recommended: ExamSummary[];
  recentlyPublished: ExamSummary[];
  activeAttempts: ActiveAttemptSummary[];
  recentlyAttempted: RecentAttemptSummary[];
}) {
  const hasAny =
    recommended.length > 0 ||
    recentlyPublished.length > 0 ||
    activeAttempts.length > 0 ||
    recentlyAttempted.length > 0;
  if (!hasAny) return null;

  return (
    <div className="space-y-9">
      {activeAttempts.length > 0 ? (
        <section aria-labelledby="continue-practicing-heading">
          <SectionHeading
            id="continue-practicing-heading"
            icon={<PlayCircle className="h-5 w-5 app-accent" aria-hidden="true" />}
            title="Continue practicing"
            href="/exams"
            linkLabel="All exams"
          />
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
            {activeAttempts.map((attempt) => (
              <Link
                key={attempt.id}
                href={attempt.href}
                className="app-surface app-surface-hover group flex items-center gap-4 rounded-2xl p-4 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--app-accent-ring)]"
              >
                <span className="grid h-11 w-11 shrink-0 place-items-center rounded-full app-accent-soft">
                  <PlayCircle className="h-5 w-5" aria-hidden="true" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="flex flex-wrap items-center gap-2">
                    <span className="rounded-full px-2 py-0.5 text-[10px] font-semibold app-pill-accent">
                      {attempt.courseCode}
                    </span>
                    <span className="rounded-full px-2 py-0.5 text-[10px] font-semibold app-pill">
                      {attempt.mode === "TIMED" ? "Timed" : "Practice"}
                    </span>
                  </span>
                  <span className="mt-1.5 block truncate text-sm font-semibold app-text">
                    {attempt.examTitle}
                  </span>
                  <span className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] app-muted">
                    <span>
                      {attempt.answeredCount} / {attempt.questionCount} answered
                    </span>
                    {attempt.deadlineAt ? (
                      <span className="inline-flex items-center gap-1 app-warning">
                        <CalendarClock className="h-3 w-3" aria-hidden="true" />
                        Due {formatDate(attempt.deadlineAt, true)}
                      </span>
                    ) : null}
                  </span>
                </span>
                <ArrowRight
                  className="h-4 w-4 shrink-0 app-muted transition-transform group-hover:translate-x-0.5 group-hover:text-[var(--app-accent)]"
                  aria-hidden="true"
                />
              </Link>
            ))}
          </div>
        </section>
      ) : null}

      {recommended.length > 0 ? (
        <section aria-labelledby="recommended-exams-heading">
          <SectionHeading
            id="recommended-exams-heading"
            icon={<Sparkles className="h-5 w-5 app-accent" aria-hidden="true" />}
            title="Recommended exams"
            href="/exams"
            linkLabel="Browse all"
          />
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {recommended.map((exam) => (
              <StudentExamCard key={exam.id} exam={exam} />
            ))}
          </div>
        </section>
      ) : null}

      {recentlyPublished.length > 0 ? (
        <section aria-labelledby="recently-published-heading">
          <SectionHeading
            id="recently-published-heading"
            icon={<BookOpenCheck className="h-5 w-5 app-accent" aria-hidden="true" />}
            title="Recently published"
            href="/exams?sort=newest"
            linkLabel="Newest exams"
          />
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {recentlyPublished.slice(0, 3).map((exam) => (
              <StudentExamCard key={exam.id} exam={exam} />
            ))}
          </div>
        </section>
      ) : null}

      {recentlyAttempted.length > 0 ? (
        <section aria-labelledby="recently-attempted-heading">
          <SectionHeading
            id="recently-attempted-heading"
            icon={<History className="h-5 w-5 app-accent" aria-hidden="true" />}
            title="Recently attempted exams"
            href="/results"
            linkLabel="View progress"
          />
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
            {recentlyAttempted.slice(0, 4).map((result) => (
              <Link
                key={result.id}
                href={`/results/${result.id}`}
                className="app-surface app-surface-hover group flex flex-col gap-3 rounded-2xl p-4 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--app-accent-ring)]"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="rounded-full px-2 py-0.5 text-[10px] font-semibold app-pill-accent">
                        {result.courseCode}
                      </span>
                      <span className="rounded-full px-2 py-0.5 text-[10px] font-semibold app-pill">
                        {result.mode === "TIMED" ? "Timed" : "Practice"}
                      </span>
                    </div>
                    <p className="mt-1.5 line-clamp-1 text-sm font-semibold app-text">
                      {result.examTitle}
                    </p>
                  </div>
                  <p className="shrink-0 text-lg font-bold app-text">
                    {result.percentage.toFixed(1)}%
                  </p>
                </div>
                <div className="flex items-center justify-between gap-2 text-[11px] app-muted">
                  <span>
                    {result.obtainedMarks} / {result.totalMarks} marks
                  </span>
                  <span>{formatDate(result.createdAt)}</span>
                </div>
              </Link>
            ))}
          </div>
        </section>
      ) : null}
    </div>
  );
}
