import { Card, CardContent } from "@/components/ui/card";

export default function AdminLoading() {
  return (
    <div className="space-y-6" aria-busy="true" aria-label="Loading administration workspace">
      <div className="h-8 w-64 animate-pulse rounded-lg bg-ink-900/10" />
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {Array.from({ length: 6 }).map((_, index) => (
          <Card key={index}>
            <CardContent className="p-5">
              <div className="h-4 w-24 animate-pulse rounded bg-ink-900/10" />
              <div className="mt-3 h-7 w-16 animate-pulse rounded bg-ink-900/10" />
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}
