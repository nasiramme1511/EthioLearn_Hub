import Link from "next/link";
import { notFound } from "next/navigation";
import { Clock3, ListChecks, LockKeyhole, PlayCircle, ShieldCheck, Timer } from "lucide-react";
import { auth } from "@/auth";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { AppError } from "@/lib/validation/errors";
import { getExamDetail } from "@/modules/academic/services/catalog-service";
import { FEATURE_KEYS, getEntitlements } from "@/modules/subscriptions/services/entitlement-service";

export default async function ExamDetailPage({ params }: { params: Promise<{ examId: string }> }) {
  const { examId } = await params;
  let exam;
  try {
    exam = await getExamDetail(examId);
  } catch (error) {
    if (error instanceof AppError && error.status === 404) notFound();
    throw error;
  }
  const session = await auth();
  const entitlements = await getEntitlements(session?.user?.id ?? null);
  const archiveAllowed = !exam.isPremium || Boolean(entitlements.features[FEATURE_KEYS.fullArchive]?.enabled);
  const ready = exam.storedQuestionCount > 0;
  const open = exam.availability === "AVAILABLE";
  const practiceHref = `/practice/${exam.id}`;
  const timedHref = `/exam-take/${exam.id}`;
  const loginHref = `/login?callbackUrl=${encodeURIComponent(practiceHref)}`;

  return (
    <div className="mx-auto max-w-5xl px-4 py-10 sm:px-6 lg:px-8">
      <div className="flex flex-wrap items-center gap-2 text-sm text-brand-700">
        <Link href="/exams" className="hover:underline">← All exams</Link>
        <span className="text-ink-500">/</span>
        <Link href={`/departments/${exam.department?.id ?? ""}`} className="hover:underline">{exam.department?.name ?? "General"}</Link>
        <span className="text-ink-500">/</span>
        <Link href={`/courses/${exam.course.id}`} className="hover:underline">{exam.course.code}</Link>
      </div>

      <div className="mt-4 grid gap-6 lg:grid-cols-3">
        <div className="lg:col-span-2">
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant="brand">{exam.course.code}</Badge>
            {exam.isPremium ? <Badge variant="amber"><LockKeyhole className="mr-1 h-3 w-3" />Premium</Badge> : <Badge>Free</Badge>}
            {exam.yearLabel ? <Badge variant="blue">{exam.yearLabel}</Badge> : null}
            <Badge variant="neutral">{exam.category === "EXIT" ? "Exit exam" : exam.category === "FRESHMAN" ? "Freshman course" : "Entrance exam"}</Badge>
            {exam.availability !== "AVAILABLE" ? (
              <Badge variant="neutral">{exam.availability === "UPCOMING" ? "Opens soon" : "Closed"}</Badge>
            ) : null}
          </div>
          <h1 className="mt-4 text-3xl font-bold text-ink-950">{exam.title}</h1>
          <p className="mt-3 text-sm leading-relaxed text-ink-600">
            {exam.description ?? `${exam.course.title} practice examination from ${exam.university.name}.`}
          </p>
          {exam.startsAt || exam.endsAt ? (
            <p className="mt-3 text-xs text-ink-500">
              {exam.startsAt ? `Opens ${exam.startsAt.toLocaleString()}` : "Open now"}
              {exam.endsAt ? ` · Closes ${exam.endsAt.toLocaleString()}` : " · No closing date"}
            </p>
          ) : null}
          {exam.instructions ? (
            <div className="mt-5 rounded-lg border border-[#e2ece6] bg-white p-4">
              <h2 className="text-sm font-semibold text-ink-900">Instructions</h2>
              <p className="mt-2 whitespace-pre-line text-sm text-ink-700">{exam.instructions}</p>
            </div>
          ) : null}
          <p className="mt-4 text-xs text-amber-900">
            Original sample practice content. This is not an official past examination paper unless explicitly verified.
          </p>

          <div className="mt-8 grid gap-3 sm:grid-cols-2">
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="flex items-center gap-2 text-sm"><ListChecks className="h-4 w-4 text-brand-600" />Questions</CardTitle>
              </CardHeader>
              <CardContent className="text-2xl font-bold text-ink-900">{exam.storedQuestionCount}</CardContent>
            </Card>
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="flex items-center gap-2 text-sm"><Clock3 className="h-4 w-4 text-brand-600" />Timed duration</CardTitle>
              </CardHeader>
              <CardContent className="text-2xl font-bold text-ink-900">{exam.durationMinutes} min</CardContent>
            </Card>
          </div>
        </div>

        <div>
          <Card className="sticky top-24">
            <CardHeader>
              <CardTitle>Choose a mode</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              {!ready ? (
                <p className="rounded-lg bg-amber-50 p-3 text-sm text-amber-900">This exam has no approved questions yet. Check back after review.</p>
              ) : null}
              {!open ? (
                <p className="rounded-lg bg-slate-50 p-3 text-sm text-slate-700">
                  {exam.availability === "UPCOMING"
                    ? "This examination has not opened yet."
                    : "This examination is closed to new attempts."}
                </p>
              ) : null}
              {!archiveAllowed ? (
                <div className="rounded-lg bg-amber-50 p-3 text-sm text-amber-900">
                  This exam is included in Premium. <Link href="/pricing" className="font-semibold underline">View plans</Link>
                </div>
              ) : null}
              {session?.user ? (
                <>
                  <Link href={practiceHref} className="block">
                    <Button className="w-full" disabled={!ready || !archiveAllowed || !open}><PlayCircle className="h-4 w-4" />Practice mode</Button>
                  </Link>
                  <Link href={timedHref} className="block">
                    <Button variant="secondary" className="w-full" disabled={!ready || !archiveAllowed || !open}><Timer className="h-4 w-4" />Timed exam</Button>
                  </Link>
                </>
              ) : (
                <Link href={loginHref} className="block"><Button className="w-full">Sign in to start</Button></Link>
              )}
              <div className="border-t border-[#e8f0ea] pt-3 text-xs text-ink-600">
                <p className="flex items-center gap-1.5"><ShieldCheck className="h-3.5 w-3.5 text-brand-600" />Practice gives instant feedback.</p>
                <p className="mt-1 flex items-center gap-1.5"><ShieldCheck className="h-3.5 w-3.5 text-brand-600" />Timed exams hide answers until submission.</p>
              </div>
              <p className="text-xs text-ink-500">Your current plan: {entitlements.planName}</p>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
