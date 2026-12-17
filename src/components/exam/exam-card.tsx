import Link from "next/link";
import { ArrowRight, Clock3, ListChecks, LockKeyhole } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import type { ExamSummary } from "@/modules/academic/repositories/catalog-repository";

export function ExamCard({ exam }: { exam: ExamSummary }) {
  return (
    <Card className="flex h-full flex-col transition-shadow hover:shadow-md">
      <CardHeader className="pb-2">
        <div className="flex flex-wrap items-center gap-2">
          <Badge variant="brand">{exam.course.code}</Badge>
          {exam.isPremium ? <Badge variant="amber"><LockKeyhole className="mr-1 h-3 w-3" />Premium</Badge> : <Badge>Free</Badge>}
          {exam.yearLabel ? <Badge variant="blue">{exam.yearLabel}</Badge> : null}
          {exam.availability !== "AVAILABLE" ? (
            <Badge variant="neutral">{exam.availability === "UPCOMING" ? "Upcoming" : "Closed"}</Badge>
          ) : null}
        </div>
        <CardTitle className="mt-3 text-base leading-snug">
          <Link href={`/exams/${exam.id}`} className="hover:text-brand-700">{exam.title}</Link>
        </CardTitle>
      </CardHeader>
      <CardContent className="flex flex-1 flex-col justify-between gap-4">
        <p className="line-clamp-2 text-sm text-ink-600">
          {exam.description ?? `${exam.course.title} preparation for ${exam.university.name}.`}
        </p>
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-ink-600">
          <span className="inline-flex items-center gap-1"><ListChecks className="h-3.5 w-3.5" />{exam.storedQuestionCount} questions</span>
          <span className="inline-flex items-center gap-1"><Clock3 className="h-3.5 w-3.5" />{exam.durationMinutes} min</span>
          <span>{exam.university.shortName ?? exam.university.name}</span>
        </div>
        <Link href={`/exams/${exam.id}`} className="inline-flex items-center gap-1 text-sm font-semibold text-brand-700 hover:underline">
          View exam <ArrowRight className="h-4 w-4" />
        </Link>
      </CardContent>
    </Card>
  );
}
