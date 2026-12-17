import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, BookOpenCheck, EyeOff } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { AppError } from "@/lib/validation/errors";
import { getQuestionBankDetail } from "@/modules/questions/services/question-discovery-service";

export const metadata: Metadata = { title: "Question preview" };

const typeLabel: Record<string, string> = {
  SINGLE_CHOICE: "Single choice",
  MULTIPLE_CHOICE: "Multiple select",
  TRUE_FALSE: "True / false",
  SHORT_ANSWER: "Short answer",
};

export default async function QuestionBankDetailPage({ params }: { params: Promise<{ questionId: string }> }) {
  const { questionId } = await params;
  let question;
  try {
    question = await getQuestionBankDetail(questionId);
  } catch (error) {
    if (error instanceof AppError && error.status === 404) notFound();
    throw error;
  }

  return (
    <div className="mx-auto max-w-4xl px-4 py-10 sm:px-6 lg:px-8">
      <Link href="/question-bank" className="inline-flex items-center gap-1 text-sm font-semibold text-brand-700 hover:underline">
        <ArrowLeft className="h-4 w-4" /> Back to question bank
      </Link>

      <div className="mt-5 flex flex-wrap items-center gap-2">
        <Badge variant="brand">{question.course.code}</Badge>
        <Badge variant="neutral">{question.difficulty}</Badge>
        <Badge variant="blue">{typeLabel[question.type] ?? question.type}</Badge>
        <Badge>{question.points} {question.points === 1 ? "mark" : "marks"}</Badge>
      </div>
      <h1 className="mt-4 text-2xl font-bold leading-snug text-ink-950">{question.text}</h1>
      <p className="mt-2 text-sm text-ink-600">
        {question.course.title} · {question.topic?.name ?? "General topic"} · {question.university.name}
      </p>

      {question.options.length > 0 ? (
        <Card className="mt-8">
          <CardHeader>
            <CardTitle className="text-base">Options</CardTitle>
          </CardHeader>
          <CardContent>
            <ol className="space-y-2">
              {question.options.map((option, index) => (
                <li key={option.id} className="rounded-lg border border-[#e2ece6] bg-white px-4 py-3 text-sm text-ink-800">
                  <span className="mr-2 font-semibold text-ink-500">{String.fromCharCode(65 + index)}.</span>
                  {option.text}
                </li>
              ))}
            </ol>
            <p className="mt-4 flex items-start gap-2 rounded-lg bg-amber-50 p-3 text-xs text-amber-900">
              <EyeOff className="mt-0.5 h-4 w-4 shrink-0" />
              Correct answers are hidden in the question bank. Practice mode gives instant feedback after you answer.
            </p>
          </CardContent>
        </Card>
      ) : (
        <Card className="mt-8">
          <CardContent className="p-5 text-sm text-ink-700">
            <p className="flex items-center gap-2 font-semibold"><EyeOff className="h-4 w-4 text-amber-700" /> Answer hidden</p>
            <p className="mt-2 text-ink-600">
              This is a {typeLabel[question.type]?.toLowerCase() ?? "written"} question. The canonical answer is never
              returned by the question bank; it is graded inside an examination attempt.
            </p>
          </CardContent>
        </Card>
      )}

      {question.exams.length > 0 ? (
        <Card className="mt-6">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base"><BookOpenCheck className="h-4 w-4 text-brand-600" /> Appears in</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            {question.exams.map((exam) => (
              <Link key={exam.id} href={`/exams/${exam.id}`} className="block rounded-lg border border-[#e2ece6] px-4 py-3 text-sm font-medium text-brand-700 hover:bg-brand-50">
                {exam.title}
              </Link>
            ))}
          </CardContent>
        </Card>
      ) : null}

      <div className="mt-8 flex flex-wrap gap-3">
        <Link href={`/exams?courseId=${question.course.id}`}><Button>Practise this course</Button></Link>
        <Link href={`/courses/${question.course.id}`}><Button variant="secondary">Open course</Button></Link>
      </div>
      <p className="mt-6 text-xs text-ink-500">
        Original sample practice content. This question is not an official examination paper unless its source is
        explicitly labelled as verified.
      </p>
    </div>
  );
}
