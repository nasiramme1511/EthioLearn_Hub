import Link from "next/link";
import { ArrowRight, Clock3, ListChecks, LockKeyhole } from "lucide-react";
import type { ExamSummary } from "@/modules/academic/repositories/catalog-repository";

export function StudentExamCard({ exam }: { exam: ExamSummary }) {
  return (
    <Link
      href={`/exams/${exam.id}`}
      className="app-surface app-surface-hover group flex h-full flex-col rounded-2xl p-5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--app-accent-ring)]"
    >
      <div className="flex flex-wrap items-center gap-2">
        <span className="rounded-full px-2.5 py-0.5 text-[11px] font-semibold app-pill-accent">
          {exam.course.code}
        </span>
        {exam.year ? (
          <span className="rounded-full px-2.5 py-0.5 text-[11px] font-semibold app-pill">
            {exam.year}
          </span>
        ) : null}
        {exam.isPremium ? (
          <span className="inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-semibold app-warning-soft">
            <LockKeyhole className="h-3 w-3" aria-hidden="true" />
            Premium
          </span>
        ) : null}
        {exam.availability !== "AVAILABLE" ? (
          <span className="rounded-full px-2.5 py-0.5 text-[11px] font-semibold app-pill">
            {exam.availability === "UPCOMING" ? "Upcoming" : "Closed"}
          </span>
        ) : null}
      </div>

      <h3 className="mt-3 line-clamp-2 text-[15px] font-semibold leading-snug app-text transition-colors group-hover:text-[var(--app-accent)]">
        {exam.title}
      </h3>
      <p className="mt-1.5 line-clamp-2 text-xs leading-relaxed app-text-secondary">
        {exam.course.title} · {exam.university.shortName ?? exam.university.name}
      </p>

      <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] app-muted">
        <span className="inline-flex items-center gap-1">
          <ListChecks className="h-3.5 w-3.5" aria-hidden="true" />
          {exam.storedQuestionCount} questions
        </span>
        <span className="inline-flex items-center gap-1">
          <Clock3 className="h-3.5 w-3.5" aria-hidden="true" />
          {exam.durationMinutes} min
        </span>
      </div>

      <div className="mt-auto flex items-center justify-between pt-4">
        <span className="inline-flex items-center gap-1 text-xs font-semibold app-accent">
          View exam
          <ArrowRight
            className="h-3.5 w-3.5 transition-transform duration-200 group-hover:translate-x-0.5"
            aria-hidden="true"
          />
        </span>
      </div>
    </Link>
  );
}
