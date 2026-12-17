import Link from "next/link";
import { ArrowRight, BookOpenText, DoorOpen, GraduationCap } from "lucide-react";
import type { StudentCategoryCount } from "@/modules/academic/repositories/catalog-repository";
import { cn } from "@/lib/utils/cn";

const icons = {
  graduation: GraduationCap,
  door: DoorOpen,
  book: BookOpenText,
} as const;

export function ExamCategoryCard({ category }: { category: StudentCategoryCount }) {
  const Icon = icons[category.icon];
  const featured = category.key === "EXIT";

  return (
    <Link
      href={category.href}
      aria-label={`Browse ${category.name}`}
      className={cn(
        "group block rounded-3xl p-5 transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--app-accent-ring)]",
        featured ? "app-featured-card" : "app-surface app-surface-hover",
      )}
    >
      <div className="flex items-start gap-4">
        <span
          className={cn(
            "grid shrink-0 place-items-center rounded-2xl transition-transform duration-200 group-hover:scale-[1.04]",
            featured ? "h-13 w-13 app-accent-soft" : "h-12 w-12 app-pill-accent",
          )}
        >
          <Icon className={featured ? "h-6 w-6" : "h-5 w-5"} aria-hidden="true" />
        </span>
        <div className="min-w-0 flex-1">
          <div className="flex items-start justify-between gap-2">
            <h3 className="text-base font-semibold leading-snug app-text sm:text-lg">
              {category.name}
            </h3>
            {featured ? (
              <span className="shrink-0 rounded-full px-2.5 py-0.5 text-[10px] font-semibold app-pill-accent">
                Core focus
              </span>
            ) : null}
          </div>
          <p className="mt-1 text-sm leading-relaxed app-text-secondary">{category.description}</p>
        </div>
      </div>

      <div className="mt-4 flex flex-wrap items-center justify-between gap-x-3 gap-y-2 border-t border-[var(--app-border)] pt-3.5">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs app-text-secondary">
          <span className="inline-flex items-center gap-1.5">
            <span
              className={cn(
                "h-2 w-2 rounded-full",
                category.examCount > 0 ? "bg-[var(--app-success)]" : "bg-[var(--app-muted)]",
              )}
              aria-hidden="true"
            />
            <strong className="font-semibold app-text">{category.examCount}</strong>{" "}
            {category.examCount === 1 ? "exam" : "exams"}
          </span>
          <span>
            <strong className="font-semibold app-text">{category.subjectCount}</strong>{" "}
            {category.subjectCount === 1 ? "subject" : "subjects"}
          </span>
          <span className="app-muted">({category.subjectsWithExams} with exams)</span>
        </div>
        <span className="inline-flex items-center gap-1 text-sm font-semibold app-accent">
          Browse{" "}
          <ArrowRight
            className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-0.5"
            aria-hidden="true"
          />
        </span>
      </div>

      {category.examCount === 0 ? (
        <p className="mt-2.5 text-[11px] app-muted">
          No published exams yet. Approved exams will appear here as soon as they are available.
        </p>
      ) : null}
    </Link>
  );
}
