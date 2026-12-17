import { Card, CardContent } from "@/components/ui/card";

export default function QuestionBankLoading() {
  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8" aria-busy="true" aria-label="Loading question bank">
      <div className="h-8 w-64 animate-pulse rounded-lg bg-ink-900/10" />
      <div className="mt-3 h-4 w-96 max-w-full animate-pulse rounded bg-ink-900/10" />
      <Card className="mt-8">
        <CardContent className="grid gap-3 p-5 md:grid-cols-3 lg:grid-cols-4">
          {Array.from({ length: 8 }).map((_, index) => (
            <div key={index} className="h-11 animate-pulse rounded-lg bg-ink-900/10" />
          ))}
        </CardContent>
      </Card>
      <div className="mt-8 grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {Array.from({ length: 6 }).map((_, index) => (
          <Card key={index}>
            <CardContent className="space-y-3 p-5">
              <div className="h-4 w-24 animate-pulse rounded bg-ink-900/10" />
              <div className="h-4 w-full animate-pulse rounded bg-ink-900/10" />
              <div className="h-4 w-2/3 animate-pulse rounded bg-ink-900/10" />
              <div className="h-3 w-1/2 animate-pulse rounded bg-ink-900/10" />
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}
