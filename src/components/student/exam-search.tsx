"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight, BookOpenCheck, Loader2, Search, X } from "lucide-react";

interface SearchExam {
  id: string;
  title: string;
  course: { code: string; title: string };
  university: { name: string; shortName: string | null };
  year: number | null;
  isPremium: boolean;
}

type SearchState = "idle" | "loading" | "success" | "error";

export function ExamSearch() {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [resultState, setResultState] = useState<{
    query: string;
    results: SearchExam[];
    status: SearchState;
  }>({ query: "", results: [], status: "idle" });
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  const trimmedQuery = query.trim();

  useEffect(() => {
    const trimmed = query.trim();
    if (trimmed.length === 0) return;
    const controller = new AbortController();
    const timeout = window.setTimeout(async () => {
      try {
        const response = await fetch(
          `/api/v1/exams?search=${encodeURIComponent(trimmed)}&limit=5&sort=newest`,
          { signal: controller.signal, headers: { Accept: "application/json" } },
        );
        if (!response.ok) throw new Error("Search request failed");
        const payload = (await response.json()) as { success: boolean; data?: SearchExam[] };
        if (!payload.success || !Array.isArray(payload.data)) throw new Error("Invalid search response");
        setResultState({ query: trimmed, results: payload.data, status: "success" });
      } catch (error) {
        if ((error as Error).name === "AbortError") return;
        setResultState({ query: trimmed, results: [], status: "error" });
      }
    }, 250);

    return () => {
      window.clearTimeout(timeout);
      controller.abort();
    };
  }, [query]);

  const matchesCurrentQuery = resultState.query === trimmedQuery;
  const status: SearchState = trimmedQuery.length === 0
    ? "idle"
    : matchesCurrentQuery
      ? resultState.status
      : "loading";
  const results = matchesCurrentQuery ? resultState.results : [];

  useEffect(() => {
    function onPointerDown(event: MouseEvent) {
      if (!containerRef.current?.contains(event.target as Node)) setOpen(false);
    }
    document.addEventListener("mousedown", onPointerDown);
    return () => document.removeEventListener("mousedown", onPointerDown);
  }, []);

  function submitSearch() {
    const trimmed = query.trim();
    setOpen(false);
    router.push(trimmed ? `/exams?search=${encodeURIComponent(trimmed)}` : "/exams");
  }

  const showPanel = open && trimmedQuery.length > 0;

  return (
    <div ref={containerRef} className="relative">
      <form
        action="/exams"
        method="get"
        role="search"
        onSubmit={(event) => {
          event.preventDefault();
          submitSearch();
        }}
      >
        <label htmlFor="student-exam-search" className="sr-only">
          Search exams
        </label>
        <div className="relative">
          <Search
            className="pointer-events-none absolute left-4 top-1/2 h-[18px] w-[18px] -translate-y-1/2 app-muted"
            aria-hidden="true"
          />
          <input
            id="student-exam-search"
            name="search"
            type="search"
            value={query}
            onChange={(event) => {
              setQuery(event.target.value);
              setOpen(true);
            }}
            onFocus={() => setOpen(true)}
            onKeyDown={(event) => {
              if (event.key === "Escape") setOpen(false);
            }}
            placeholder="Search exams..."
            autoComplete="off"
            role="combobox"
            aria-expanded={showPanel}
            aria-controls="student-exam-search-results"
            aria-autocomplete="list"
            className="app-input h-14 w-full rounded-2xl pl-11 pr-20 text-[15px] shadow-[var(--app-shadow)] sm:h-16 sm:rounded-[1.25rem] sm:text-base"
          />
          <div className="absolute right-3 top-1/2 flex -translate-y-1/2 items-center gap-1">
            {status === "loading" && query.trim().length > 0 ? (
              <Loader2 className="h-4 w-4 animate-spin app-muted" aria-hidden="true" />
            ) : null}
            {query.length > 0 ? (
              <button
                type="button"
                onClick={() => {
                  setQuery("");
                  setOpen(false);
                }}
                aria-label="Clear exam search"
                className="grid h-8 w-8 place-items-center rounded-full app-muted transition-colors hover:bg-[var(--app-surface-3)] hover:text-[var(--app-text)]"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            ) : null}
            <button
              type="submit"
              aria-label="Search"
              className="app-accent-bg grid h-9 w-9 place-items-center rounded-full transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--app-accent-ring)]"
            >
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </div>
      </form>

      <div aria-live="polite" className="sr-only">
        {showPanel && status === "loading" ? "Searching exams" : null}
        {showPanel && status === "success"
          ? `${results.length} ${results.length === 1 ? "exam" : "exams"} found`
          : null}
      </div>

      {showPanel ? (
        <div
          id="student-exam-search-results"
          className="app-surface absolute left-0 right-0 top-[calc(100%+0.5rem)] z-30 overflow-hidden rounded-2xl p-2"
        >
          {status === "loading" ? (
            <div className="space-y-2 p-1" aria-hidden="true">
              {[0, 1, 2].map((item) => (
                <div key={item} className="flex items-center gap-3 rounded-xl p-3">
                  <div className="h-9 w-9 animate-pulse rounded-xl bg-[var(--app-surface-3)]" />
                  <div className="flex-1 space-y-2">
                    <div className="h-3.5 w-2/3 animate-pulse rounded bg-[var(--app-surface-3)]" />
                    <div className="h-3 w-1/3 animate-pulse rounded bg-[var(--app-surface-3)]" />
                  </div>
                </div>
              ))}
            </div>
          ) : status === "error" ? (
            <div className="p-4 text-sm">
              <p className="font-medium app-text">We couldn&apos;t load exam results right now.</p>
              <button
                type="button"
                onClick={submitSearch}
                className="mt-2 font-semibold app-accent hover:underline"
              >
                Open the full exam search page
              </button>
            </div>
          ) : results.length === 0 ? (
            <div className="p-4 text-center">
              <BookOpenCheck className="mx-auto h-5 w-5 app-muted" aria-hidden="true" />
              <p className="mt-2 text-sm font-medium app-text">
                No published exams match &ldquo;{query.trim()}&rdquo;
              </p>
              <p className="mt-1 text-xs app-muted">
                Try a course code, subject, department or university name.
              </p>
            </div>
          ) : (
            <>
              <ul className="space-y-1" aria-label="Exam search results">
                {results.map((exam) => (
                  <li key={exam.id}>
                    <Link
                      href={`/exams/${exam.id}`}
                      onClick={() => setOpen(false)}
                      className="flex items-center gap-3 rounded-xl p-2.5 transition-colors hover:bg-[var(--app-surface-3)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--app-accent-ring)]"
                    >
                      <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl app-pill-accent text-[11px] font-bold">
                        {exam.course.code.slice(0, 4)}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm font-semibold app-text">
                          {exam.title}
                        </span>
                        <span className="mt-0.5 block truncate text-xs app-muted">
                          {exam.course.title} · {exam.university.shortName ?? exam.university.name}
                          {exam.year ? ` · ${exam.year}` : ""}
                        </span>
                      </span>
                      <ArrowRight className="h-4 w-4 shrink-0 app-muted" aria-hidden="true" />
                    </Link>
                  </li>
                ))}
              </ul>
              <button
                type="button"
                onClick={submitSearch}
                className="mt-1 flex w-full items-center justify-center gap-1 rounded-xl px-3 py-2.5 text-xs font-semibold app-accent transition-colors hover:bg-[var(--app-surface-3)]"
              >
                View all results <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </>
          )}
        </div>
      ) : null}
    </div>
  );
}
