export default function StudentLoading() {
  return (
    <div className="space-y-6" aria-busy="true" aria-label="Loading student workspace">
      <div className="space-y-2">
        <div className="h-3 w-28 animate-pulse rounded bg-[var(--app-surface-3)]" />
        <div className="h-8 w-64 max-w-full animate-pulse rounded-lg bg-[var(--app-surface-3)]" />
        <div className="h-4 w-80 max-w-full animate-pulse rounded bg-[var(--app-surface-3)]" />
      </div>
      <div className="h-14 w-full animate-pulse rounded-2xl bg-[var(--app-surface-3)] sm:h-16" />
      <div className="app-surface rounded-3xl p-5 sm:p-6">
        <div className="h-5 w-36 animate-pulse rounded bg-[var(--app-surface-3)]" />
        <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
          {Array.from({ length: 4 }).map((_, index) => (
            <div
              key={index}
              className="rounded-2xl border border-[var(--app-border)] bg-[var(--app-surface-2)] p-4"
            >
              <div className="h-3 w-20 animate-pulse rounded bg-[var(--app-surface-3)]" />
              <div className="mt-3 h-7 w-14 animate-pulse rounded bg-[var(--app-surface-3)]" />
            </div>
          ))}
        </div>
        <div className="mt-5 h-2.5 w-full animate-pulse rounded-full bg-[var(--app-surface-3)]" />
      </div>
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        {Array.from({ length: 3 }).map((_, index) => (
          <div key={index} className="app-surface h-44 animate-pulse rounded-3xl" />
        ))}
      </div>
    </div>
  );
}
