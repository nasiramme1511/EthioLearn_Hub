import Link from "next/link";
import { ArrowRight, BookOpen, FileText, LockKeyhole } from "lucide-react";
import type { MaterialRecord } from "@/modules/learning/repositories/material-repository";

export function RecentStudyMaterials({ materials }: { materials: MaterialRecord[] }) {
  return (
    <section aria-labelledby="study-materials-heading">
      <div className="mb-4 flex items-center justify-between gap-3">
        <h2 id="study-materials-heading" className="flex items-center gap-2 text-base font-semibold app-text sm:text-lg">
          <BookOpen className="h-5 w-5 app-accent" aria-hidden="true" />
          Study materials
        </h2>
        <Link
          href="/materials"
          className="inline-flex items-center gap-1 text-xs font-semibold app-accent hover:underline"
        >
          View All
          <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
        </Link>
      </div>

      {materials.length === 0 ? (
        <div className="app-surface flex flex-col items-start gap-3 rounded-2xl border-dashed p-5 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-3">
            <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full app-accent-soft">
              <FileText className="h-5 w-5" aria-hidden="true" />
            </span>
            <div>
              <p className="text-sm font-semibold app-text">New resources will appear here</p>
              <p className="mt-0.5 text-xs app-text-secondary">
                No study materials have been published yet. Textbooks, notes and PDFs will show
                up here as soon as they are approved.
              </p>
            </div>
          </div>
          <Link
            href="/materials"
            className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-[var(--app-border)] bg-[var(--app-surface-2)] px-3.5 py-2 text-xs font-semibold app-text transition-colors hover:border-[var(--app-border-strong)] hover:text-[var(--app-accent)]"
          >
            Open library <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </Link>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {materials.map((material) => (
            <Link
              key={material.id}
              href={`/materials/${material.id}`}
              className="app-surface app-surface-hover group flex h-full flex-col rounded-2xl p-5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--app-accent-ring)]"
            >
              <div className="flex flex-wrap items-center gap-2">
                <span className="rounded-full px-2.5 py-0.5 text-[11px] font-semibold app-pill-accent">
                  {material.type.replaceAll("_", " ")}
                </span>
                {material.isPremium ? (
                  <span className="inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-semibold app-warning-soft">
                    <LockKeyhole className="h-3 w-3" aria-hidden="true" />
                    Premium
                  </span>
                ) : null}
                {material.course ? (
                  <span className="rounded-full px-2.5 py-0.5 text-[11px] font-semibold app-pill">
                    {material.course.code}
                  </span>
                ) : null}
              </div>
              <h3 className="mt-3 line-clamp-2 text-sm font-semibold leading-snug app-text transition-colors group-hover:text-[var(--app-accent)]">
                {material.title}
              </h3>
              <p className="mt-1 line-clamp-2 text-xs app-text-secondary">
                {material.description ?? material.university.name}
              </p>
              <div className="mt-auto flex items-center justify-between pt-4 text-[11px] app-muted">
                <span className="inline-flex items-center gap-1">
                  <FileText className="h-3.5 w-3.5" aria-hidden="true" />
                  {material.files.length > 0 ? "PDF available" : "PDF pending"}
                </span>
                <span className="inline-flex items-center gap-1 font-semibold app-accent">
                  Open <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                </span>
              </div>
            </Link>
          ))}
        </div>
      )}
    </section>
  );
}
