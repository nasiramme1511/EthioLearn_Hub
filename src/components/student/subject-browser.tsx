"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { ArrowLeft, BookOpen, Search, SearchX, X } from "lucide-react";
import type { CategoryDefinition } from "@/modules/academic/domain/categories";
import type { BrowseSubject } from "@/modules/academic/repositories/catalog-repository";
import {
  filterBrowseSubjects,
  subjectSearchPlaceholder,
  type SubjectFilter,
} from "@/modules/analytics/domain/student-dashboard";
import { cn } from "@/lib/utils/cn";
import { SubjectCard } from "./subject-card";

export function SubjectBrowser({
  category,
  subjects,
  totalSubjects,
  subjectsWithExams,
  totalExams,
}: {
  category: Pick<CategoryDefinition, "key" | "name" | "description">;
  subjects: BrowseSubject[];
  totalSubjects: number;
  subjectsWithExams: number;
  totalExams: number;
}) {
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState<SubjectFilter>("all");

  const filtered = useMemo(
    () => filterBrowseSubjects(subjects, { search, filter }),
    [subjects, search, filter],
  );

  const hasActiveFilters = search.trim().length > 0 || filter !== "all";

  return (
    <div className="space-y-5">
      <div>
        <Link
          href="/dashboard"
          className="inline-flex items-center gap-1.5 rounded-full px-1 py-1 text-sm font-medium app-text-secondary transition-colors hover:text-[var(--app-accent)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--app-accent-ring)]"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          Back
        </Link>
      </div>

      <header className="flex items-start justify-between gap-3">
        <div className="min-w-0 flex-1">
          <h1 className="text-xl font-bold leading-tight tracking-tight app-text sm:text-2xl">
            {category.name}
          </h1>
          <p className="mt-1.5 line-clamp-2 text-xs app-text-secondary sm:text-sm">
            {category.description}
          </p>
        </div>
        <div className="flex shrink-0 items-stretch gap-2">
          <div className="app-surface-flat min-w-[4.25rem] rounded-2xl px-3 py-2 text-center">
            <p className="text-[10px] uppercase tracking-wide app-muted">total</p>
            <p className="text-lg font-bold leading-tight app-text">{totalSubjects}</p>
          </div>
          <div className="app-surface-flat min-w-[4.25rem] rounded-2xl px-3 py-2 text-center">
            <p className="text-[10px] uppercase tracking-wide app-muted">exams</p>
            <p className="text-lg font-bold leading-tight app-accent">{totalExams}</p>
          </div>
        </div>
      </header>

      <div className="border-t border-[var(--app-border)]" />

      <div>
        <label htmlFor="subject-search" className="sr-only">
          Search subjects
        </label>
        <div className="relative">
          <Search
            className="pointer-events-none absolute left-4 top-1/2 h-[18px] w-[18px] -translate-y-1/2 app-muted"
            aria-hidden="true"
          />
          <input
            id="subject-search"
            type="search"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder={subjectSearchPlaceholder(category.key)}
            autoComplete="off"
            className="app-input h-14 w-full rounded-2xl pl-11 pr-11 text-[15px] shadow-[var(--app-shadow)] sm:rounded-[1.25rem]"
          />
          {search.length > 0 ? (
            <button
              type="button"
              onClick={() => setSearch("")}
              aria-label="Clear subject search"
              className="absolute right-3 top-1/2 grid h-8 w-8 -translate-y-1/2 place-items-center rounded-full app-muted transition-colors hover:bg-[var(--app-surface-3)] hover:text-[var(--app-text)]"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          ) : null}
        </div>
      </div>

      <div
        className="app-surface-flat inline-flex max-w-full flex-wrap items-center gap-1 rounded-full p-1"
        role="group"
        aria-label="Filter subjects"
      >
        <button
          type="button"
          aria-pressed={filter === "all"}
          onClick={() => setFilter("all")}
          className={cn(
            "rounded-full px-3.5 py-2 text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--app-accent-ring)] sm:text-sm",
            filter === "all"
              ? "bg-[var(--app-surface-3)] app-text shadow-sm"
              : "app-text-secondary hover:text-[var(--app-text)]",
          )}
        >
          All Subjects ({totalSubjects})
        </button>
        <button
          type="button"
          aria-pressed={filter === "with-exams"}
          onClick={() => setFilter("with-exams")}
          className={cn(
            "inline-flex items-center gap-1.5 rounded-full px-3.5 py-2 text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--app-accent-ring)] sm:text-sm",
            filter === "with-exams"
              ? "bg-[var(--app-surface-3)] app-text shadow-sm"
              : "app-text-secondary hover:text-[var(--app-text)]",
          )}
        >
          <span className="h-1.5 w-1.5 rounded-full bg-[var(--app-success)]" aria-hidden="true" />
          With Exams ({subjectsWithExams})
        </button>
      </div>

      <div aria-live="polite" className="text-xs app-muted">
        {totalSubjects === 0
          ? "No subjects in this category yet."
          : `Showing ${filtered.length} of ${totalSubjects} ${totalSubjects === 1 ? "subject" : "subjects"}.`}
      </div>

      {totalSubjects === 0 ? (
        <div className="app-surface rounded-3xl p-8 text-center">
          <BookOpen className="mx-auto h-7 w-7 app-muted" aria-hidden="true" />
          <h2 className="mt-3 text-base font-semibold app-text">No subjects published yet</h2>
          <p className="mx-auto mt-1 max-w-md text-sm app-text-secondary">
            Subjects for {category.name} will appear here once they are added to the catalog.
          </p>
          <Link
            href="/dashboard"
            className="mt-4 inline-flex items-center gap-1.5 rounded-full border border-[var(--app-border)] bg-[var(--app-surface-2)] px-4 py-2 text-xs font-semibold app-text transition-colors hover:border-[var(--app-border-strong)]"
          >
            Back to dashboard
          </Link>
        </div>
      ) : filtered.length === 0 ? (
        <div className="app-surface rounded-3xl p-8 text-center">
          <SearchX className="mx-auto h-7 w-7 app-muted" aria-hidden="true" />
          <h2 className="mt-3 text-base font-semibold app-text">
            {filter === "with-exams" && search.trim().length === 0
              ? "No subjects have published exams yet"
              : "No subjects match your filters"}
          </h2>
          <p className="mx-auto mt-1 max-w-md text-sm app-text-secondary">
            {filter === "with-exams" && search.trim().length === 0
              ? "Switch to All Subjects to see subjects whose exams are still in preparation."
              : "Try a different subject name, code or clear the current filters."}
          </p>
          {hasActiveFilters ? (
            <button
              type="button"
              onClick={() => {
                setSearch("");
                setFilter("all");
              }}
              className="mt-4 inline-flex items-center gap-1.5 rounded-full border border-[var(--app-border)] bg-[var(--app-surface-2)] px-4 py-2 text-xs font-semibold app-text transition-colors hover:border-[var(--app-border-strong)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--app-accent-ring)]"
            >
              Clear search and filters
            </button>
          ) : null}
        </div>
      ) : (
        <ul className="grid grid-cols-1 gap-3 md:grid-cols-2" aria-label="Subjects">
          {filtered.map((subject) => (
            <li key={subject.id}>
              <SubjectCard subject={subject} />
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
