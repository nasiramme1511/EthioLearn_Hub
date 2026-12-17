"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AlertTriangle, ArrowLeft, ArrowRight, Flag, Timer } from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { apiFetch } from "@/lib/utils/api-client";
import { formatRemaining } from "@/modules/examinations/domain/attempt-rules";
import type { AnswerState, AttemptState } from "@/modules/examinations/services/attempt-service";

export function TimedExam({ initialState, examId }: { initialState: AttemptState; examId: string }) {
  const router = useRouter();
  const attemptId = initialState.attempt.id;
  const deadlineValue = initialState.attempt.deadlineAt;
  const storageKey = `ethiolearn:attempt:${attemptId}`;
  const [answers, setAnswers] = useState<Record<string, AnswerState>>(initialState.answers);
  const initialIndex = Math.max(
    0,
    initialState.questions.findIndex((question) => question.id === initialState.attempt.currentQuestionId),
  );
  const [index, setIndex] = useState(initialIndex);
  const [selected, setSelected] = useState<string[]>(initialState.answers[initialState.questions[initialIndex]?.id ?? ""]?.selectedOptionIds ?? []);
  const [remaining, setRemaining] = useState<string>("--:--:--");
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const submittedRef = useRef(false);
  const restoredRef = useRef(false);

  const question = initialState.questions[index];
  const total = initialState.questions.length;
  const answeredCount = useMemo(() => Object.values(answers).filter((answer) => answer.answered).length, [answers]);
  const flaggedCount = useMemo(() => Object.values(answers).filter((answer) => answer.flagged).length, [answers]);

  const submit = useCallback(async () => {
    if (submittedRef.current) return;
    setSubmitting(true);
    try {
      const result = await apiFetch<{ resultId: string | null }>(`/api/v1/attempts/${attemptId}/submit`, { method: "POST" });
      submittedRef.current = true;
      localStorage.removeItem(storageKey);
      toast.success("Exam submitted");
      router.push(result.resultId ? `/results/${result.resultId}` : "/results");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Submission failed");
      setSubmitting(false);
    }
  }, [attemptId, router, storageKey]);

  useEffect(() => {
    if (!deadlineValue) return;
    const deadline = new Date(deadlineValue);
    const serverOffsetMs = new Date(initialState.serverNow).getTime() - Date.now();
    const tick = () => {
      const serverNow = new Date(Date.now() + serverOffsetMs);
      setRemaining(formatRemaining(deadline, serverNow));
      if (deadline.getTime() <= serverNow.getTime() && !submittedRef.current) void submit();
    };
    queueMicrotask(tick);
    const interval = setInterval(tick, 1000);
    return () => clearInterval(interval);
  }, [deadlineValue, initialState.serverNow, submit]);

  useEffect(() => {
    const interval = setInterval(() => {
      void apiFetch(`/api/v1/attempts/${attemptId}/heartbeat`, { method: "POST" }).catch(() => undefined);
    }, 60_000);
    return () => clearInterval(interval);
  }, [attemptId]);

  useEffect(() => {
    if (restoredRef.current) return;
    restoredRef.current = true;
    let active = true;
    queueMicrotask(() => {
      if (!active) return;
      try {
        const raw = localStorage.getItem(storageKey);
        if (!raw) return;
        const local = JSON.parse(raw) as Record<string, AnswerState>;
        setAnswers((previous) => ({ ...previous, ...local }));
        const current = initialState.questions[index];
        if (current && local[current.id]) setSelected(local[current.id]!.selectedOptionIds);
      } catch {
        localStorage.removeItem(storageKey);
      }
    });
    return () => { active = false; };
  }, [storageKey, initialState.questions, index]);

  async function persist(questionId: string, nextSelected: string[], nextAnswers?: Record<string, AnswerState>) {
    const source = nextAnswers ?? answers;
    const previous = source[questionId];
    const nextState: AnswerState = {
      selectedOptionIds: nextSelected,
      textAnswer: previous?.textAnswer ?? null,
      booleanAnswer: previous?.booleanAnswer ?? null,
      flagged: previous?.flagged ?? false,
      visited: true,
      answered: nextSelected.length > 0 || Boolean(previous?.textAnswer) || previous?.booleanAnswer !== null,
    };
    const merged = { ...source, [questionId]: nextState };
    setAnswers(merged);
    try {
      localStorage.setItem(storageKey, JSON.stringify(merged));
      await apiFetch(`/api/v1/attempts/${attemptId}/answers`, {
        method: "PUT",
        body: JSON.stringify({
          questionId,
          selectedOptionIds: nextSelected,
          textAnswer: nextState.textAnswer,
          booleanAnswer: nextState.booleanAnswer,
        }),
      });
    } catch {
      toast.error("Answer saved on this device. It will sync when the connection returns.");
    }
  }

  function goTo(nextIndex: number) {
    const nextQuestion = initialState.questions[nextIndex];
    if (!nextQuestion) return;
    setIndex(nextIndex);
    setSelected(answers[nextQuestion.id]?.selectedOptionIds ?? []);
    void apiFetch(`/api/v1/attempts/${attemptId}/current`, {
      method: "POST",
      body: JSON.stringify({ questionId: nextQuestion.id }),
    }).catch(() => undefined);
  }

  async function toggleFlag() {
    if (!question || submittedRef.current) return;
    const flagged = !answers[question.id]?.flagged;
    try {
      await apiFetch(`/api/v1/attempts/${attemptId}/flag`, {
        method: "POST",
        body: JSON.stringify({ questionId: question.id, flagged }),
      });
      setAnswers((previous) => ({
        ...previous,
        [question.id]: {
          selectedOptionIds: previous[question.id]?.selectedOptionIds ?? selected,
          textAnswer: previous[question.id]?.textAnswer ?? null,
          booleanAnswer: previous[question.id]?.booleanAnswer ?? null,
          flagged,
          visited: true,
          answered: previous[question.id]?.answered ?? false,
        },
      }));
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not update flag");
    }
  }

  if (!question) return <Card><CardContent className="p-8 text-center text-sm text-ink-600">No questions available.</CardContent></Card>;

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_280px]">
      <div>
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div>
            <Link href={`/exams/${examId}`} className="text-sm text-brand-700 hover:underline">← Leave exam</Link>
            <h1 className="mt-1 text-2xl font-bold text-ink-950">{initialState.attempt.examTitle}</h1>
            <p className="text-xs text-ink-600">{initialState.attempt.courseCode} · {initialState.attempt.universityName}</p>
          </div>
          <Button variant="secondary" size="sm" onClick={() => setConfirmOpen(true)} disabled={submitting}>
            Submit exam
          </Button>
        </div>

        <Card>
          <CardHeader className="border-b border-[#edf3ef]">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <Badge variant="brand">Question {index + 1} of {total}</Badge>
              <span className="text-xs text-ink-600">{question.points} mark{question.points === 1 ? "" : "s"}</span>
            </div>
            <CardTitle className="mt-4 text-lg leading-relaxed">{question.text}</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4 pt-5">
            {question.type === "SHORT_ANSWER" ? (
              <input
                className="input-surface h-11 w-full rounded-lg px-3 text-sm"
                placeholder="Type your answer"
                value={answers[question.id]?.textAnswer ?? ""}
                onChange={(event) => void persist(question.id, selected, {
                  ...answers,
                  [question.id]: {
                    ...(answers[question.id] ?? { selectedOptionIds: [], flagged: false, visited: true, answered: false, booleanAnswer: null }),
                    textAnswer: event.target.value,
                  },
                })}
              />
            ) : question.type === "TRUE_FALSE" ? (
              <div className="grid grid-cols-2 gap-3">
                {[true, false].map((value) => (
                  <button
                    key={String(value)}
                    type="button"
                    onClick={() => {
                      setSelected([]);
                      void persist(question.id, [], {
                        ...answers,
                        [question.id]: {
                          selectedOptionIds: [],
                          textAnswer: null,
                          booleanAnswer: value,
                          flagged: answers[question.id]?.flagged ?? false,
                          visited: true,
                          answered: true,
                        },
                      });
                    }}
                    className={`rounded-lg border px-4 py-3 text-sm font-medium ${answers[question.id]?.booleanAnswer === value ? "border-brand-500 bg-brand-50 text-brand-800" : "border-[#d5e2da] bg-white text-ink-700"}`}
                  >
                    {value ? "True" : "False"}
                  </button>
                ))}
              </div>
            ) : (
              <div className="space-y-2">
                {question.options.map((option) => {
                  const isSelected = selected.includes(option.id);
                  return (
                    <button
                      key={option.id}
                      type="button"
                      onClick={() => {
                        const next = question.type === "SINGLE_CHOICE"
                          ? [option.id]
                          : isSelected
                            ? selected.filter((id) => id !== option.id)
                            : [...selected, option.id];
                        setSelected(next);
                        void persist(question.id, next);
                      }}
                      className={`flex w-full items-start gap-3 rounded-lg border px-4 py-3 text-left text-sm transition-colors ${
                        isSelected ? "border-brand-500 bg-brand-50" : "border-[#dfe9e3] bg-white hover:border-brand-300"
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

            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#edf3ef] pt-4">
              <Button variant="secondary" size="sm" onClick={() => goTo(index - 1)} disabled={index === 0}>
                <ArrowLeft className="h-4 w-4" /> Previous
              </Button>
              <div className="flex gap-2">
                <Button variant={answers[question.id]?.flagged ? "primary" : "secondary"} size="sm" onClick={() => void toggleFlag()}>
                  <Flag className="h-4 w-4" /> {answers[question.id]?.flagged ? "Marked" : "Mark for review"}
                </Button>
                <Button variant="secondary" size="sm" onClick={() => goTo(index + 1)} disabled={index >= total - 1}>
                  Next <ArrowRight className="h-4 w-4" />
                </Button>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      <aside className="space-y-4">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="flex items-center gap-2 text-sm"><Timer className="h-4 w-4 text-brand-600" />Time remaining</CardTitle>
          </CardHeader>
          <CardContent>
            <p className={`text-3xl font-bold tabular-nums ${remaining !== "--:--:--" && remaining.startsWith("00:") ? "text-red-600" : "text-ink-900"}`}>{remaining}</p>
            <p className="mt-2 text-xs text-ink-600">The server deadline is authoritative. The exam submits automatically when time runs out.</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2"><CardTitle className="text-sm">Question palette</CardTitle></CardHeader>
          <CardContent>
            <div className="grid grid-cols-6 gap-1.5">
              {initialState.questions.map((item, itemIndex) => {
                const answer = answers[item.id];
                const classes = answer?.flagged
                  ? "bg-amber-400 text-amber-950"
                  : answer?.answered
                    ? "bg-brand-100 text-brand-800"
                    : "bg-ink-900/5 text-ink-600";
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => goTo(itemIndex)}
                    className={`h-8 rounded text-xs font-semibold ${itemIndex === index ? "ring-2 ring-brand-600 ring-offset-1" : ""} ${classes}`}
                  >
                    {itemIndex + 1}
                  </button>
                );
              })}
            </div>
            <div className="mt-4 space-y-1 text-xs text-ink-600">
              <p><span className="mr-2 inline-block h-2.5 w-2.5 rounded bg-brand-100" />Answered ({answeredCount})</p>
              <p><span className="mr-2 inline-block h-2.5 w-2.5 rounded bg-amber-400" />Marked ({flaggedCount})</p>
              <p><span className="mr-2 inline-block h-2.5 w-2.5 rounded bg-ink-900/10" />Unanswered ({total - answeredCount})</p>
            </div>
          </CardContent>
        </Card>
      </aside>

      {confirmOpen ? (
        <div className="fixed inset-0 z-50 grid place-items-center bg-ink-950/50 p-4" role="dialog" aria-modal="true" aria-labelledby="submit-title">
          <Card className="w-full max-w-md">
            <CardHeader>
              <CardTitle id="submit-title" className="flex items-center gap-2"><AlertTriangle className="h-5 w-5 text-amber-600" />Submit this exam?</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4 text-sm text-ink-600">
              <p>{answeredCount} answered, {total - answeredCount} unanswered, {flaggedCount} marked for review.</p>
              <p>You cannot change answers after submission. Feedback becomes available on the result page.</p>
              <div className="flex justify-end gap-2">
                <Button variant="secondary" size="sm" onClick={() => setConfirmOpen(false)} disabled={submitting}>Keep working</Button>
                <Button size="sm" onClick={() => void submit()} disabled={submitting}>{submitting ? "Submitting…" : "Confirm submission"}</Button>
              </div>
            </CardContent>
          </Card>
        </div>
      ) : null}
    </div>
  );
}
