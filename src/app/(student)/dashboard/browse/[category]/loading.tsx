export default function SubjectBrowseLoading() {
  return (
    <div className="space-y-5" aria-busy="true" aria-label="Loading subjects">
      <div className="h-5 w-16 animate-pulse rounded-full bg-[var(--app-surface-3)]" />
      <div className="flex items-start justify-between gap-3">
        <div className="flex-1 space-y-2">
          <div className="h-7 w-2/3 animate-pulse rounded-lg bg-[var(--app-surface-3)]" />
          <div className="h-4 w-1/2 animate-pulse rounded-lg bg-[var(--app-surface-3)]" />
        </div>
        <div className="flex gap-2">
          <div className="h-16 w-[4.25rem] animate-pulse rounded-2xl bg-[var(--app-surface-3)]" />
          <div className="h-16 w-[4.25rem] animate-pulse rounded-2xl bg-[var(--app-surface-3)]" />
        </div>
      </div>
      <div className="h-px bg-[var(--app-border)]" />
      <div className="h-14 animate-pulse rounded-2xl bg-[var(--app-surface-3)]" />
      <div className="h-11 w-72 max-w-full animate-pulse rounded-full bg-[var(--app-surface-3)]" />
      <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
        {Array.from({ length: 6 }).map((_, index) => (
          <div key={index} className="app-surface flex items-center gap-4 rounded-2xl p-4">
            <div className="h-12 w-12 shrink-0 animate-pulse rounded-full bg-[var(--app-surface-3)]" />
            <div className="flex-1 space-y-2">
              <div className="h-4 w-2/3 animate-pulse rounded bg-[var(--app-surface-3)]" />
              <div className="h-3 w-1/3 animate-pulse rounded bg-[var(--app-surface-3)]" />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
