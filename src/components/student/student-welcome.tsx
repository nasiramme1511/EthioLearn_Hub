export function StudentWelcome({ firstName }: { firstName: string }) {
  return (
    <section className="space-y-1.5">
      <p className="text-[11px] font-semibold uppercase tracking-[0.2em] app-accent">
        EthioLearn Hub
      </p>
      <h1 className="text-2xl font-bold tracking-tight app-text sm:text-3xl">
        Welcome, {firstName}
      </h1>
      <p className="max-w-2xl text-sm app-text-secondary">
        Continue your preparation and work toward your academic goals.
      </p>
    </section>
  );
}
