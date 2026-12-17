"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, ArrowRight, CheckCircle2, RotateCcw, XCircle } from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { apiFetch } from "@/lib/utils/api-client";
import type { AnswerState, AttemptState } from "@/modules/examinations/services/attempt-service";

interface CheckResult {
  correct: boolean;
  correctOptionIds: string[];
  earnedPoints: number;
  explanation: string | null;
  feedback: string;
}

export function PracticeSession({ initialState, examId }: { initialState: AttemptState; examId: string }) {
  const router = useRouter();
  const [answers, setAnswers] = useState<Record<string, AnswerState>>(initialState.answers);
  const initialIndex = Math.max(
    0,
    initialState.questions.findIndex((question) => question.id === initialState.attempt.currentQuestionId),
  );
  const [index, setIndex] = useState(initialIndex);
  const [selected, setSelected] = useState<string[]>(initialState.answers[initialState.questions[initialIndex]?.id ?? ""]?.selectedOptionIds ?? []);
  const [textAnswer, setTextAnswer] = useState<string>(initialState.answers[initialState.questions[initialIndex]?.id ?? ""]?.textAnswer ?? "");
  const [booleanAnswer, setBooleanAnswer] = useState<boolean | null>(initialState.answers[initialState.questions[initialIndex]?.id ?? ""]?.booleanAnswer ?? null);
  const [feedback, setFeedback] = useState<CheckResult | null>(null);
  const [showExplanation, setShowExplanation] = useState(false);
  const [pending, setPending] = useState(false);

  const question = initialState.questions[index];
  const total = initialState.questions.length;
  const answeredCount = Object.values(answers).filter((answer) => answer.answered).length;

  function applyAnswer(nextIndex: number) {
    const nextQuestion = initialState.questions[nextIndex];
    if (!nextQuestion) return;
    const answer = answers[nextQuestion.id];
    setSelected(answer?.selectedOptionIds ?? []);
    setTextAnswer(answer?.textAnswer ?? "");
    setBooleanAnswer(answer?.booleanAnswer ?? null);
    setFeedback(null);
    setShowExplanation(false);
    setIndex(nextIndex);
    void apiFetch(`/api/v1/attempts/${initialState.attempt.id}/current`, {
      method: "POST",
      body: JSON.stringify({ questionId: nextQuestion.id }),
    }).catch(() => undefined);
  }

  async function submitAnswer() {
    if (!question || pending) return;
    setPending(true);
    try {
      const selectedOptionIds = question.type === "SINGLE_CHOICE" ? selected.slice(0, 1) : selected;
      await apiFetch(`/api/v1/attempts/${initialState.attempt.id}/answers`, {
        method: "PUT",
        body: JSON.stringify({
          questionId: question.id,
          selectedOptionIds,
          textAnswer: textAnswer || null,
          booleanAnswer,
        }),
      });
      const result = await apiFetch<CheckResult>(`/api/v1/attempts/${initialState.attempt.id}/check`, {
        method: "POST",
        body: JSON.stringify({ questionId: question.id, submitted: true }),
      });
      setAnswers((previous) => ({
        ...previous,
        [question.id]: {
          selectedOptionIds,
          textAnswer: textAnswer || null,
          booleanAnswer,
          flagged: previous[question.id]?.flagged ?? false,
          visited: true,
          answered: true,
        },
      }));
      setFeedback(result);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not save answer");
    } finally {
      setPending(false);
    }
  }

  async function restart() {
    setPending(true);
    try {
      await apiFetch(`/api/v1/exams/${examId}/attempts/restart`, { method: "POST" });
      toast.success("Practice restarted");
      router.refresh();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not restart");
      setPending(false);
    }
  }

  if (!question) {
    return <Card><CardContent className="p-8 text-center text-sm text-ink-600">This exam has no questions available.</CardContent></Card>;
  }

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_260px]">
      <div>
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div>
            <Link href={`/exams/${examId}`} className="text-sm text-brand-700 hover:underline">← Exam details</Link>
            <h1 className="mt-1 text-2xl font-bold text-ink-950">{initialState.attempt.examTitle}</h1>
            <p className="text-xs text-ink-600">Practice mode · answers are revealed only after you submit.</p>
          </div>
          <Button variant="secondary" size="sm" onClick={() => void restart()} disabled={pending}>
            <RotateCcw className="h-4 w-4" /> Restart
          </Button>
        </div>

        <Card>
          <CardHeader className="border-b border-[#edf3ef]">
            <div className="flex items-center justify-between gap-3">
              <Badge variant="brand">Question {index + 1} of {total}</Badge>
              <span className="text-xs text-ink-600">{question.points} mark{question.points === 1 ? "" : "s"}</span>
            </div>
            <CardTitle className="mt-4 text-lg leading-relaxed">{question.text}</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4 pt-5">
            {question.type === "SHORT_ANSWER" ? (
              <Input value={textAnswer} onChange={(event) => setTextAnswer(event.target.value)} placeholder="Type your answer" />
            ) : question.type === "TRUE_FALSE" ? (
              <div className="grid grid-cols-2 gap-3">
                {[true, false].map((value) => (
                  <button
                    key={String(value)}
                    type="button"
                    onClick={() => setBooleanAnswer(value)}
                    className={`rounded-lg border px-4 py-3 text-sm font-medium ${booleanAnswer === value ? "border-brand-500 bg-brand-50 text-brand-800" : "border-[#d5e2da] bg-white text-ink-700"}`}
                  >
                    {value ? "True" : "False"}
                  </button>
                ))}
              </div>
            ) : (
              <div className="space-y-2">
                {question.options.map((option) => {
                  const isSelected = selected.includes(option.id);
                  const revealCorrect = Boolean(feedback?.correctOptionIds.includes(option.id));
                  return (
                    <button
                      key={option.id}
                      type="button"
                      onClick={() => {
                        if (feedback) return;
                        setSelected((previous) =>
                          question.type === "SINGLE_CHOICE"
                            ? [option.id]
                            : previous.includes(option.id)
                              ? previous.filter((id) => id !== option.id)
                              : [...previous, option.id],
                        );
                      }}
                      className={`flex w-full items-start gap-3 rounded-lg border px-4 py-3 text-left text-sm transition-colors ${
                        revealCorrect
                          ? "border-brand-500 bg-brand-50"
                          : isSelected
                            ? "border-brand-400 bg-brand-50/60"
                            : "border-[#dfe9e3] bg-white hover:border-brand-300"
                      }`}
                    >
                      <span className="mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded border border-[#c9d8cf] text-xs font-semibold text-ink-600">
                        {String.fromCharCode(65 + option.position)}
                      </span>
                      <span>{option.text}</span>
                    </button>
                  );
                })}
              </div>
            )}

            {feedback ? (
              <div className={`rounded-lg p-4 text-sm ${feedback.correct ? "bg-brand-50 text-brand-900" : "bg-red-50 text-red-900"}`}>
                <p className="flex items-center gap-2 font-semibold">
                  {feedback.correct ? <CheckCircle2 className="h-4 w-4" /> : <XCircle className="h-4 w-4" />}
                  {feedback.feedback}
                </p>
                {feedback.explanation ? (
                  <>
                    <Button variant="ghost" size="sm" className="mt-2 px-0" onClick={() => setShowExplanation((value) => !value)}>
                      {showExplanation ? "Hide explanation" : "Show explanation"}
                    </Button>
                    {showExplanation ? <p className="mt-2 leading-relaxed">{feedback.explanation}</p> : null}
                  </>
                ) : (
                  <p className="mt-2 text-xs opacity-80">Detailed explanations are included in Premium.</p>
                )}
              </div>
            ) : null}

            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#edf3ef] pt-4">
              <Button variant="secondary" size="sm" onClick={() => applyAnswer(index - 1)} disabled={index === 0}>
                <ArrowLeft className="h-4 w-4" /> Previous
              </Button>
              <div className="flex gap-2">
                {!feedback ? (
                  <Button size="sm" onClick={() => void submitAnswer()} disabled={pending || (selected.length === 0 && !textAnswer && booleanAnswer === null)}>
                    {pending ? "Checking…" : "Submit answer"}
                  </Button>
                ) : null}
                <Button variant="secondary" size="sm" onClick={() => applyAnswer(index + 1)} disabled={index >= total - 1}>
                  Next <ArrowRight className="h-4 w-4" />
                </Button>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      <aside className="space-y-4">
        <Card>
          <CardHeader className="pb-2"><CardTitle className="text-sm">Your progress</CardTitle></CardHeader>
          <CardContent>
            <p className="text-2xl font-bold text-ink-900">{answeredCount}<span className="text-base font-normal text-ink-500">/{total}</span></p>
            <div className="mt-2 h-2 overflow-hidden rounded-full bg-ink-900/10">
              <div className="h-full rounded-full bg-brand-500 transition-all" style={{ width: `${total ? (answeredCount / total) * 100 : 0}%` }} />
            </div>
            <p className="mt-3 text-xs text-ink-600">Answers save as you go. You can close this page and continue later.</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2"><CardTitle className="text-sm">Jump to question</CardTitle></CardHeader>
          <CardContent>
            <div className="grid grid-cols-6 gap-1.5">
              {initialState.questions.map((item, itemIndex) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => applyAnswer(itemIndex)}
                  className={`h-8 rounded text-xs font-semibold ${itemIndex === index ? "bg-brand-600 text-white" : answers[item.id]?.answered ? "bg-brand-100 text-brand-800" : "bg-ink-900/5 text-ink-600"}`}
                >
                  {itemIndex + 1}
                </button>
              ))}
            </div>
          </CardContent>
        </Card>
      </aside>
    </div>
  );
}
