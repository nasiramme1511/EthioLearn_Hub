"use client";

import Link from "next/link";
import { Bar, BarChart, CartesianGrid, Cell, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { AlertTriangle, CheckCircle2, CircleHelp, Clock3, Target, XCircle } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import type { ResultDetail } from "@/modules/results/services/result-service";

interface HistoryItem {
  id: string;
  examTitle: string;
  courseCode: string;
  percentage: number;
  obtainedMarks: number;
  totalMarks: number;
  passed: boolean | null;
  createdAt: string;
}

function formatDuration(seconds: number) {
  const minutes = Math.floor(seconds / 60);
  const remaining = seconds % 60;
  return `${minutes}m ${remaining}s`;
}

function SourceNotice({ label }: { label: string }) {
  const isAi = label.toLowerCase().includes("ai-generated");
  const isOfficial = label.toLowerCase().includes("official");
  return (
    <p className={`mt-2 rounded-md px-2.5 py-1.5 text-xs ${isAi ? "bg-violet-50 text-violet-900" : isOfficial ? "bg-sky-50 text-sky-900" : "bg-brand-50 text-brand-900"}`}>
      {isAi ? <AlertTriangle className="mr-1 inline h-3.5 w-3.5" /> : <CircleHelp className="mr-1 inline h-3.5 w-3.5" />}
      {label}
      {isAi ? " — verify independently; it is not official exam guidance." : null}
    </p>
  );
}

export function ResultReview({ result, history }: { result: ResultDetail; history: HistoryItem[] }) {
  const scoreData = [
    { name: "Correct", value: result.correctCount, color: "#1fa46d" },
    { name: "Incorrect", value: result.incorrectCount, color: "#dc2626" },
    { name: "Unanswered", value: result.unansweredCount, color: "#94a3b8" },
  ].filter((item) => item.value > 0);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <Link href="/results" className="text-sm text-brand-700 hover:underline">← All results</Link>
          <h1 className="mt-2 text-3xl font-bold text-ink-950">{result.exam.title}</h1>
          <p className="mt-1 text-sm text-ink-600">
            {result.exam.course.code} · {result.exam.university.name} · {result.attempt.mode === "TIMED" ? "Timed exam" : "Practice"}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {result.passed !== null ? (
            result.passed
              ? <Badge variant="brand"><CheckCircle2 className="mr-1 h-3.5 w-3.5" />Passed threshold</Badge>
              : <Badge variant="red"><XCircle className="mr-1 h-3.5 w-3.5" />Below threshold</Badge>
          ) : <Badge>No pass threshold configured</Badge>}
          <Badge variant="blue"><Clock3 className="mr-1 h-3.5 w-3.5" />{formatDuration(result.timeSpentSeconds)}</Badge>
        </div>
      </div>

      <section className="grid gap-4 lg:grid-cols-[280px_1fr]">
        <Card>
          <CardHeader className="pb-2"><CardTitle className="text-sm">Score</CardTitle></CardHeader>
          <CardContent className="flex flex-col items-center">
            <div className="h-44 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={[{ value: result.percentage }, { value: Math.max(0, 100 - result.percentage) }]}
                    dataKey="value"
                    innerRadius={55}
                    outerRadius={75}
                    startAngle={90}
                    endAngle={-270}
                    stroke="none"
                  >
                    <Cell fill="#1fa46d" />
                    <Cell fill="#e6eee9" />
                  </Pie>
                  <Tooltip formatter={(value) => `${Number(value).toFixed(0)}%`} />
                </PieChart>
              </ResponsiveContainer>
            </div>
            <p className="-mt-28 text-center">
              <span className="text-4xl font-bold text-ink-950">{result.percentage.toFixed(1)}%</span>
              <span className="block text-xs text-ink-600">{result.obtainedMarks} / {result.totalMarks} marks</span>
            </p>
            <div className="mt-20 grid w-full grid-cols-3 gap-2 text-center text-xs">
              <div><p className="font-bold text-brand-700">{result.correctCount}</p><p className="text-ink-600">Correct</p></div>
              <div><p className="font-bold text-red-600">{result.incorrectCount}</p><p className="text-ink-600">Incorrect</p></div>
              <div><p className="font-bold text-ink-500">{result.unansweredCount}</p><p className="text-ink-600">Unanswered</p></div>
            </div>
            {result.exam.passMarkPercent !== null ? (
              <p className="mt-4 text-center text-xs text-ink-600">Pass threshold: {result.exam.passMarkPercent}%</p>
            ) : null}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm">Topic performance</CardTitle>
            <p className="text-xs text-ink-600">Correct answers by topic in this attempt.</p>
          </CardHeader>
          <CardContent className="h-64">
            {result.topics.length === 0 ? (
              <p className="text-sm text-ink-600">No topic data was recorded for this attempt.</p>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={result.topics} margin={{ top: 8, right: 8, left: -20, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} />
                  <XAxis dataKey="topicName" tick={{ fontSize: 11 }} interval={0} />
                  <YAxis domain={[0, 100]} tick={{ fontSize: 11 }} />
                  <Tooltip formatter={(value) => `${Number(value).toFixed(0)}%`} />
                  <Bar dataKey="percentage" fill="#43bf88" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            )}
          </CardContent>
        </Card>
      </section>

      {scoreData.length > 0 ? (
        <Card>
          <CardHeader className="pb-2"><CardTitle className="text-sm">Answer breakdown</CardTitle></CardHeader>
          <CardContent className="h-48">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={scoreData} layout="vertical" margin={{ left: 20 }}>
                <CartesianGrid strokeDasharray="3 3" horizontal={false} />
                <XAxis type="number" allowDecimals={false} tick={{ fontSize: 11 }} />
                <YAxis type="category" dataKey="name" width={90} tick={{ fontSize: 11 }} />
                <Tooltip />
                <Bar dataKey="value" radius={[0, 4, 4, 0]}>
                  {scoreData.map((entry) => <Cell key={entry.name} fill={entry.color} />)}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>
      ) : null}

      <section className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <Card>
          <CardHeader className="pb-2"><CardTitle className="text-sm">Topics to strengthen</CardTitle></CardHeader>
          <CardContent className="space-y-2">
            {result.weakTopics.length === 0 ? (
              <p className="text-sm text-ink-600">No topic fell below the 60% review threshold in this attempt.</p>
            ) : result.weakTopics.map((topic) => (
              <div key={topic.topicId ?? topic.topicName} className="flex items-center justify-between gap-3 rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-900">
                <span>{topic.topicName}</span>
                <span className="font-semibold">{topic.percentage}% ({topic.total} questions)</span>
              </div>
            ))}
            <div className="mt-4 rounded-lg border border-brand-200 bg-brand-50 p-3 text-sm text-brand-900">
              <p className="flex items-center gap-2 font-semibold"><Target className="h-4 w-4" />Suggested next practice</p>
              <p className="mt-1">{result.suggestion.label}</p>
              <p className="mt-1 text-xs opacity-80">{result.suggestion.reason}</p>
              <Link href={`/practice/${result.suggestion.examId}`} className="mt-2 inline-block"><Button size="sm">Start suggested practice</Button></Link>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2"><CardTitle className="text-sm">Attempt history</CardTitle></CardHeader>
          <CardContent className="space-y-2">
            {history.length === 0 ? <p className="text-sm text-ink-600">No earlier attempts recorded.</p> : history.map((item) => (
              <Link
                key={item.id}
                href={`/results/${item.id}`}
                className={`flex items-center justify-between rounded-lg border px-3 py-2 text-sm ${item.id === result.id ? "border-brand-300 bg-brand-50" : "border-[#e2ece6] bg-white hover:border-brand-200"}`}
              >
                <span>
                  <span className="font-semibold text-ink-900">{item.percentage.toFixed(1)}%</span>
                  <span className="ml-2 text-xs text-ink-600">{new Date(item.createdAt).toLocaleDateString()}</span>
                </span>
                <span className="text-xs text-ink-600">{item.obtainedMarks}/{item.totalMarks} marks</span>
              </Link>
            ))}
          </CardContent>
        </Card>
      </section>

      <section>
        <h2 className="text-xl font-semibold text-ink-950">Question review</h2>
        <p className="mt-1 text-sm text-ink-600">Answers and approved explanations are visible only after submission.</p>
        <div className="mt-4 space-y-3">
          {result.questions.map((question, index) => (
            <details key={question.questionId} className="card-surface group rounded-xl">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-3 p-5">
                <div className="flex items-start gap-3">
                  <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-ink-900/5 text-xs font-semibold text-ink-700">{index + 1}</span>
                  <div>
                    <p className="text-sm font-medium text-ink-900">{question.questionText}</p>
                    <p className="mt-1 text-xs text-ink-600">{question.topicName} · {question.earnedPoints}/{question.possiblePoints} marks</p>
                  </div>
                </div>
                <Badge variant={question.correct ? "brand" : question.answered ? "red" : "neutral"}>
                  {question.correct ? "Correct" : question.answered ? "Incorrect" : "Unanswered"}
                </Badge>
              </summary>
              <div className="border-t border-[#edf3ef] p-5 pt-4">
                {question.options.length > 0 ? (
                  <ul className="space-y-2">
                    {question.options.map((option) => {
                      const selected = question.selectedOptionIds.includes(option.id);
                      const correct = question.correctOptionIds.includes(option.id);
                      return (
                        <li
                          key={option.id}
                          className={`rounded-lg border px-3 py-2 text-sm ${correct ? "border-brand-400 bg-brand-50 text-brand-900" : selected ? "border-red-300 bg-red-50 text-red-900" : "border-[#e2ece6] text-ink-700"}`}
                        >
                          {option.text}
                          <span className="ml-2 text-xs font-semibold">
                            {correct ? "✓ Correct option" : selected ? "✗ Your selection" : ""}
                          </span>
                        </li>
                      );
                    })}
                  </ul>
                ) : (
                  <p className="text-sm text-ink-700">
                    Your answer: {question.selectedOptionTexts.length > 0
                      ? question.selectedOptionTexts.join(", ")
                      : question.answered ? "Text response recorded" : "No answer recorded"}
                  </p>
                )}
                <SourceNotice label={question.sourceLabel} />
                {question.explanation ? (
                  <div className="mt-3 rounded-lg bg-ink-900/5 p-3 text-sm text-ink-800">
                    <p className="font-semibold">Approved explanation</p>
                    <p className="mt-1 leading-relaxed">{question.explanation}</p>
                    <SourceNotice label={question.explanationLabel ?? question.sourceLabel} />
                  </div>
                ) : null}
              </div>
            </details>
          ))}
        </div>
      </section>
    </div>
  );
}
