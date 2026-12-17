import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowRight, CheckCircle2, Clock3, XCircle } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { getAuthContext } from "@/lib/auth/context";
import { listHistory } from "@/modules/results/services/result-service";

export const metadata: Metadata = {
  title: "Exam Results",
};

export default async function ResultsPage({
  searchParams,
}: {
  searchParams: Promise<{ mode?: string }>;
}) {
  const auth = await getAuthContext();
  if (!auth) redirect(`/login?callbackUrl=${encodeURIComponent("/results")}`);

  const { mode: rawMode } = await searchParams;
  const mode = rawMode === "TIMED" || rawMode === "PRACTICE" ? rawMode : undefined;
  const results = await listHistory(auth.userId, undefined, mode);

  const avgScore =
    results.length > 0
      ? results.reduce((sum, item) => sum + item.percentage, 0) / results.length
      : null;
  const passedCount = results.filter((item) => item.passed === true).length;

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-ink-950">Your examination results</h1>
          <p className="mt-1 text-sm text-ink-600">
            Review past attempts, topic breakdowns, and detailed explanations.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Link href="/results">
            <Button variant={!mode ? "primary" : "secondary"} size="sm">All</Button>
          </Link>
          <Link href="/results?mode=TIMED">
            <Button variant={mode === "TIMED" ? "primary" : "secondary"} size="sm">Timed</Button>
          </Link>
          <Link href="/results?mode=PRACTICE">
            <Button variant={mode === "PRACTICE" ? "primary" : "secondary"} size="sm">Practice</Button>
          </Link>
          <Link href="/exams">
            <Button size="sm">Take an exam</Button>
          </Link>
        </div>
      </header>

      <section className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <Card>
          <CardContent className="p-4">
            <p className="text-xs text-ink-600">Completed exams</p>
            <p className="mt-1 text-xl font-bold text-ink-950">{results.length}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-xs text-ink-600">Average score</p>
            <p className="mt-1 text-xl font-bold text-ink-950">
              {avgScore !== null ? `${avgScore.toFixed(1)}%` : "—"}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-xs text-ink-600">Passed threshold</p>
            <p className="mt-1 text-xl font-bold text-ink-950">{passedCount}</p>
          </CardContent>
        </Card>
      </section>

      {results.length === 0 ? (
        <Card>
          <CardContent className="space-y-3 p-8 text-center">
            <p className="text-base font-medium text-ink-900">No results recorded yet</p>
            <p className="text-sm text-ink-600">
              Once you submit a practice or timed examination, your score report will appear here.
            </p>
            <Link href="/exams" className="inline-block pt-2">
              <Button>Browse published exams</Button>
            </Link>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-3">
          {results.map((result) => (
            <Card key={result.id}>
              <CardContent className="flex flex-wrap items-center justify-between gap-4 p-5">
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge variant="brand">{result.courseCode}</Badge>
                    <Badge variant={result.mode === "TIMED" ? "amber" : "neutral"}>{result.mode}</Badge>
                    {result.passed === true ? (
                      <Badge variant="brand">
                        <CheckCircle2 className="mr-1 h-3 w-3" />
                        Passed
                      </Badge>
                    ) : result.passed === false ? (
                      <Badge variant="red">
                        <XCircle className="mr-1 h-3 w-3" />
                        Below pass mark
                      </Badge>
                    ) : null}
                  </div>
                  <h2 className="text-base font-semibold text-ink-950">{result.examTitle}</h2>
                  <p className="flex flex-wrap items-center gap-2 text-xs text-ink-600">
                    <span>{result.courseTitle}</span>
                    <span>·</span>
                    <span className="inline-flex items-center gap-1">
                      <Clock3 className="h-3 w-3" />
                      {Math.floor(result.timeSpentSeconds / 60)}m {result.timeSpentSeconds % 60}s
                    </span>
                    <span>·</span>
                    <span>{new Date(result.createdAt).toLocaleString()}</span>
                  </p>
                </div>
                <div className="flex items-center gap-4">
                  <div className="text-right">
                    <p className="text-xl font-bold text-ink-950">{result.percentage.toFixed(1)}%</p>
                    <p className="text-xs text-ink-600">
                      {result.obtainedMarks} / {result.totalMarks} marks
                    </p>
                  </div>
                  <Link href={`/results/${result.id}`}>
                    <Button variant="secondary" size="sm">
                      Review <ArrowRight className="ml-1 h-4 w-4" />
                    </Button>
                  </Link>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
