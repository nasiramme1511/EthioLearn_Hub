import Link from "next/link";
import { ChevronRight } from "lucide-react";
import type { BrowseSubject } from "@/modules/academic/repositories/catalog-repository";
import { subjectAbbreviation } from "@/modules/analytics/domain/student-dashboard";
import { cn } from "@/lib/utils/cn";

function toneFor(subject: { code: string; name: string }) {
  const source = `${subject.code}${subject.name}`;
  let hash = 0;
  for (let index = 0; index < source.length; index += 1) {
    hash = (hash * 31 + source.charCodeAt(index)) % 6;
  }
  return hash;
}

function subtitleFor(subject: BrowseSubject) {
  if (subject.examCount === 0) return "Exams in preparation";
  if (subject.years.length > 0) {
    return subject.years
      .slice(0, 3)
      .map((year) => String(year))
      .join(" · ");
  }
  return "Published exams available";
}

export function SubjectCard({ subject }: { subject: BrowseSubject }) {
  const abbreviation = subjectAbbreviation(subject);
  const tone = toneFor(subject);
  const available = subject.examCount > 0;

  return (
    <Link
      href={subject.href}
      aria-label={`Open ${subject.name} — ${subject.examCount} ${subject.examCount === 1 ? "exam" : "exams"}`}
      className="app-surface app-surface-hover group flex items-center gap-4 rounded-2xl p-4 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--app-accent-ring)]"
    >
      <span
        className="subject-tile grid h-12 w-12 shrink-0 place-items-center rounded-full text-sm font-bold"
        data-tone={tone}
        aria-hidden="true"
      >
        {abbreviation}
      </span>
      <span className="min-w-0 flex-1">
        <span className="flex items-start justify-between gap-2">
          <span className="truncate text-[15px] font-semibold app-text" title={subject.name}>
            {subject.name}
          </span>
          <span
            className={cn(
              "shrink-0 rounded-full px-2.5 py-0.5 text-[11px] font-semibold",
              available ? "app-pill-success" : "app-pill",
            )}
          >
            {subject.examCount} {subject.examCount === 1 ? "Exam" : "Exams"}
          </span>
        </span>
        <span className="mt-1 flex items-center justify-between gap-2">
          <span className="flex min-w-0 items-center gap-1.5 text-xs app-text-secondary">
            <span
              className={cn(
                "h-1.5 w-1.5 shrink-0 rounded-full",
                available ? "bg-[var(--app-success)]" : "bg-[var(--app-muted)]",
              )}
              aria-hidden="true"
            />
            <span className="truncate">{subtitleFor(subject)}</span>
          </span>
          <span className="inline-flex shrink-0 items-center gap-0.5 text-xs font-semibold app-accent">
            Open
            <ChevronRight
              className="h-3.5 w-3.5 transition-transform duration-200 group-hover:translate-x-0.5"
              aria-hidden="true"
            />
          </span>
        </span>
      </span>
    </Link>
  );
}
