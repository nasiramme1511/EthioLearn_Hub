"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { ArrowDown, ArrowUp, Trash2 } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input, Label, Select, Textarea } from "@/components/ui/input";
import { apiFetch } from "@/lib/utils/api-client";

interface ExamQuestion {
  id: string;
  position: number;
  points: number;
  question: {
    id: string;
    text: string;
    type: string;
    difficulty: string;
    status: string;
    topic: { id: string; name: string } | null;
    options: Array<{ id: string; text: string; position: number; isCorrect: boolean }>;
  };
}

interface ExamData {
  id: string;
  title: string;
  description: string | null;
  instructions: string | null;
  status: string;
  category: string;
  durationMinutes: number;
  passMarkPercent: number | null;
  maxAttempts: number | null;
  retakeCooldownHours: number | null;
  accessPolicy: string;
  isPremium: boolean;
  questionCount: number;
  totalMarks: number;
  startsAt: string | null;
  endsAt: string | null;
  publishedAt: string | null;
  university: { id: string; name: string; shortName: string | null };
  department: { id: string; name: string; code: string; college: { id: string; name: string; code: string } | null } | null;
  course: { id: string; code: string; title: string };
  createdBy: { id: string; name: string | null; email: string };
}

const statusVariant: Record<string, "brand" | "amber" | "neutral" | "blue" | "red"> = {
  DRAFT: "neutral",
  PENDING_REVIEW: "amber",
  PUBLISHED: "brand",
  ARCHIVED: "red",
};

function dateTimeValue(value: string | null) {
  return value ? value.slice(0, 16) : "";
}

export function ExamDetailClient({
  exam,
  questions,
  availableQuestions,
  canWrite,
}: {
  exam: ExamData;
  questions: ExamQuestion[];
  availableQuestions: Array<{
    id: string;
    text: string;
    type: string;
    difficulty: string;
    points: number;
    course: { code: string };
    topic: { name: string } | null;
  }>;
  canWrite: boolean;
}) {
  const router = useRouter();
  const [pending, setPending] = useState<string | null>(null);
  const [editing, setEditing] = useState(false);
  const [title, setTitle] = useState(exam.title);
  const [description, setDescription] = useState(exam.description ?? "");
  const [instructions, setInstructions] = useState(exam.instructions ?? "");
  const [durationMinutes, setDurationMinutes] = useState(String(exam.durationMinutes));
  const [passMark, setPassMark] = useState(exam.passMarkPercent === null ? "" : String(exam.passMarkPercent));
  const [accessPolicy, setAccessPolicy] = useState(exam.accessPolicy);
  const [startsAt, setStartsAt] = useState(dateTimeValue(exam.startsAt));
  const [endsAt, setEndsAt] = useState(dateTimeValue(exam.endsAt));
  const [selectedQuestion, setSelectedQuestion] = useState(availableQuestions[0]?.id ?? "");
  const [questionPoints, setQuestionPoints] = useState(
    String(availableQuestions[0]?.points ?? 1),
  );
  const [savingPoints, setSavingPoints] = useState<string | null>(null);

  const ordered = [...questions].sort((left, right) => left.position - right.position);

  async function run(action: string, request: () => Promise<unknown>, success: string) {
    setPending(action);
    try {
      await request();
      toast.success(success);
      router.refresh();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "The action failed");
    } finally {
      setPending(null);
    }
  }

  async function handleStatus(action: string) {
    await run(
      action,
      () =>
        apiFetch(`/api/v1/admin/exams/${exam.id}/status`, {
          method: "POST",
          body: JSON.stringify({ action }),
        }),
      `Examination moved to ${action}`,
    );
  }

  async function handleMetadata(event: React.FormEvent) {
    event.preventDefault();
    await run(
      "metadata",
      () =>
        apiFetch(`/api/v1/admin/exams/${exam.id}`, {
          method: "PATCH",
          body: JSON.stringify({
            title,
            description: description || null,
            instructions: instructions || null,
            durationMinutes: Number(durationMinutes) || 45,
            passMarkPercent: passMark === "" ? null : Number(passMark),
            accessPolicy,
            startsAt: startsAt ? new Date(startsAt).toISOString() : null,
            endsAt: endsAt ? new Date(endsAt).toISOString() : null,
          }),
        }),
      "Examination updated",
    );
    setEditing(false);
  }

  async function handleAddQuestion(event: React.FormEvent) {
    event.preventDefault();
    if (!selectedQuestion) return;
    await run(
      "add-question",
      () =>
        apiFetch(`/api/v1/admin/exams/${exam.id}/questions`, {
          method: "POST",
          body: JSON.stringify({ questionId: selectedQuestion, points: Number(questionPoints) || 1 }),
        }),
      "Question added",
    );
  }

  async function handlePoints(link: ExamQuestion, value: string) {
    const points = Number(value);
    if (!Number.isInteger(points) || points < 1) {
      toast.error("Points must be a positive whole number");
      return;
    }
    setSavingPoints(link.id);
    try {
      await apiFetch(`/api/v1/admin/exams/${exam.id}/questions/${link.id}`, {
        method: "PATCH",
        body: JSON.stringify({ points }),
      });
      toast.success("Marks updated");
      router.refresh();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not update marks");
    } finally {
      setSavingPoints(null);
    }
  }

  async function handleMove(index: number, direction: -1 | 1) {
    const target = index + direction;
    if (target < 0 || target >= ordered.length) return;
    const items = ordered.map((link, position) => ({ examQuestionId: link.id, position }));
    [items[index], items[target]] = [items[target]!, items[index]!];
    await run(
      "reorder",
      () =>
        apiFetch(`/api/v1/admin/exams/${exam.id}/questions/reorder`, {
          method: "POST",
          body: JSON.stringify({ items }),
        }),
      "Question order updated",
    );
  }

  async function handleRemove(link: ExamQuestion) {
    if (!window.confirm("Remove this question from the examination?")) return;
    await run(
      `remove-${link.id}`,
      () => apiFetch(`/api/v1/admin/exams/${exam.id}/questions/${link.id}`, { method: "DELETE" }),
      "Question removed",
    );
  }

  const editable = exam.status === "DRAFT";

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <Link href="/admin/exams" className="text-sm font-semibold text-brand-700 hover:underline">← All examinations</Link>
          <div className="mt-2 flex flex-wrap items-center gap-2">
            <Badge variant={statusVariant[exam.status] ?? "neutral"}>{exam.status.replace("_", " ")}</Badge>
            <Badge variant="brand">{exam.course.code}</Badge>
            <Badge variant="neutral">{exam.category}</Badge>
            {exam.isPremium ? <Badge variant="amber">Premium</Badge> : null}
          </div>
          <h1 className="mt-2 text-2xl font-bold text-ink-950">{exam.title}</h1>
          <p className="mt-1 text-sm text-ink-600">
            {exam.university.name}{exam.department ? ` · ${exam.department.name}` : ""} · {exam.questionCount} questions · {exam.totalMarks} marks
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {exam.status === "PUBLISHED" ? (
            <Link href={`/exams/${exam.id}`}><Button variant="secondary" size="sm">Student preview</Button></Link>
          ) : null}
          {canWrite && exam.status === "DRAFT" ? (
            <Button size="sm" disabled={pending === "submit"} onClick={() => handleStatus("submit")}>Submit for review</Button>
          ) : null}
          {canWrite && (exam.status === "DRAFT" || exam.status === "PENDING_REVIEW") ? (
            <Button size="sm" disabled={pending === "publish"} onClick={() => handleStatus("publish")}>Publish</Button>
          ) : null}
          {canWrite && (exam.status === "PUBLISHED" || exam.status === "PENDING_REVIEW") ? (
            <Button size="sm" variant="secondary" disabled={pending === "unpublish"} onClick={() => handleStatus("unpublish")}>Unpublish</Button>
          ) : null}
          {canWrite && exam.status !== "ARCHIVED" ? (
            <Button size="sm" variant="danger" disabled={pending === "archive"} onClick={() => handleStatus("archive")}>Archive</Button>
          ) : null}
          {canWrite && exam.status === "ARCHIVED" ? (
            <Button size="sm" variant="secondary" disabled={pending === "restore"} onClick={() => handleStatus("restore")}>Restore to draft</Button>
          ) : null}
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          <Card>
            <CardHeader className="flex flex-wrap items-center justify-between gap-2">
              <CardTitle className="text-base">Questions ({ordered.length})</CardTitle>
              {canWrite && editable ? (
                <Badge variant="neutral">Draft — editable</Badge>
              ) : (
                <Badge variant="amber">Unpublish to change questions</Badge>
              )}
            </CardHeader>
            <CardContent className="space-y-3">
              {ordered.length === 0 ? (
                <p className="rounded-lg bg-[#f7faf8] p-4 text-sm text-ink-600">No questions yet. Add a published question below.</p>
              ) : ordered.map((link, index) => (
                <div key={link.id} className="rounded-lg border border-[#e2ece6] p-4">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-ink-900">{index + 1}. {link.question.text}</p>
                      <p className="mt-1 text-xs text-ink-500">
                        {link.question.topic?.name ?? "General"} · {link.question.type} · {link.question.difficulty} · question status {link.question.status}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <label className="text-xs font-semibold text-ink-600">
                        Marks
                        <Input
                          type="number"
                          min={1}
                          defaultValue={link.points}
                          className="ml-1 inline-block h-9 w-20"
                          disabled={!canWrite || !editable || savingPoints === link.id}
                          onBlur={(event) => {
                            if (Number(event.target.value) !== link.points) void handlePoints(link, event.target.value);
                          }}
                        />
                      </label>
                      {canWrite && editable ? (
                        <>
                          <Button variant="ghost" size="icon" aria-label="Move up" disabled={index === 0 || pending === "reorder"} onClick={() => handleMove(index, -1)}>
                            <ArrowUp className="h-4 w-4" />
                          </Button>
                          <Button variant="ghost" size="icon" aria-label="Move down" disabled={index === ordered.length - 1 || pending === "reorder"} onClick={() => handleMove(index, 1)}>
                            <ArrowDown className="h-4 w-4" />
                          </Button>
                          <Button variant="ghost" size="icon" aria-label="Remove question" disabled={pending === `remove-${link.id}`} onClick={() => handleRemove(link)}>
                            <Trash2 className="h-4 w-4 text-red-600" />
                          </Button>
                        </>
                      ) : null}
                    </div>
                  </div>
                </div>
              ))}
            </CardContent>
          </Card>

          {canWrite && editable ? (
            <Card>
              <CardHeader><CardTitle className="text-base">Add a published question</CardTitle></CardHeader>
              <CardContent>
                {availableQuestions.length === 0 ? (
                  <p className="text-sm text-ink-600">No other published questions from this course are available. Publish more questions first.</p>
                ) : (
                  <form onSubmit={handleAddQuestion} className="grid gap-3 md:grid-cols-4">
                    <label className="md:col-span-3">
                      <Label htmlFor="add-question">Question</Label>
                      <Select
                        id="add-question"
                        value={selectedQuestion}
                        className="mt-1"
                        onChange={(event) => {
                          setSelectedQuestion(event.target.value);
                          const found = availableQuestions.find((item) => item.id === event.target.value);
                          setQuestionPoints(String(found?.points ?? 1));
                        }}
                      >
                        {availableQuestions.map((item) => (
                          <option key={item.id} value={item.id}>{item.text.slice(0, 90)}</option>
                        ))}
                      </Select>
                    </label>
                    <label>
                      <Label htmlFor="add-points">Marks</Label>
                      <Input id="add-points" type="number" min={1} value={questionPoints} onChange={(event) => setQuestionPoints(event.target.value)} className="mt-1" />
                    </label>
                    <div className="md:col-span-4">
                      <Button type="submit" size="sm" disabled={pending === "add-question"}>Add question</Button>
                    </div>
                  </form>
                )}
              </CardContent>
            </Card>
          ) : null}
        </div>

        <div className="space-y-6">
          <Card>
            <CardHeader className="flex items-center justify-between gap-2">
              <CardTitle className="text-base">Metadata</CardTitle>
              {canWrite && editable ? (
                <Button size="sm" variant="secondary" onClick={() => setEditing((previous) => !previous)}>{editing ? "Cancel" : "Edit"}</Button>
              ) : null}
            </CardHeader>
            <CardContent className="space-y-2 text-sm text-ink-700">
              {!editing ? (
                <>
                  <p><span className="font-semibold">Status:</span> {exam.status.replace("_", " ")}</p>
                  <p><span className="font-semibold">Access:</span> {exam.accessPolicy}</p>
                  <p><span className="font-semibold">Duration:</span> {exam.durationMinutes} minutes</p>
                  <p><span className="font-semibold">Pass mark:</span> {exam.passMarkPercent === null ? "Not set" : `${exam.passMarkPercent}%`}</p>
                  <p><span className="font-semibold">Published:</span> {exam.publishedAt ? new Date(exam.publishedAt).toLocaleString() : "Not published"}</p>
                  <p><span className="font-semibold">Created by:</span> {exam.createdBy.name ?? exam.createdBy.email}</p>
                  {exam.description ? <p className="pt-2 text-ink-600">{exam.description}</p> : null}
                  {exam.instructions ? (
                    <div className="pt-2">
                      <p className="font-semibold">Instructions</p>
                      <p className="mt-1 whitespace-pre-line text-ink-600">{exam.instructions}</p>
                    </div>
                  ) : null}
                </>
              ) : (
                <form onSubmit={handleMetadata} className="grid gap-3">
                  <label><Label htmlFor="edit-title">Title</Label><Input id="edit-title" value={title} onChange={(event) => setTitle(event.target.value)} className="mt-1" required /></label>
                  <label><Label htmlFor="edit-description">Description</Label><Textarea id="edit-description" value={description} onChange={(event) => setDescription(event.target.value)} className="mt-1" /></label>
                  <label><Label htmlFor="edit-instructions">Instructions</Label><Textarea id="edit-instructions" value={instructions} onChange={(event) => setInstructions(event.target.value)} className="mt-1" /></label>
                  <div className="grid grid-cols-2 gap-2">
                    <label><Label htmlFor="edit-duration">Duration</Label><Input id="edit-duration" type="number" min={1} value={durationMinutes} onChange={(event) => setDurationMinutes(event.target.value)} className="mt-1" /></label>
                    <label><Label htmlFor="edit-pass">Pass %</Label><Input id="edit-pass" type="number" min={0} max={100} value={passMark} onChange={(event) => setPassMark(event.target.value)} className="mt-1" /></label>
                  </div>
                  <label>
                    <Label htmlFor="edit-access">Access policy</Label>
                    <Select id="edit-access" value={accessPolicy} onChange={(event) => setAccessPolicy(event.target.value)} className="mt-1">
                      <option value="PUBLIC">Public</option>
                      <option value="ENROLLED">Enrolled students</option>
                      <option value="SUBSCRIPTION">Premium subscription</option>
                      <option value="INVITE_ONLY">Invitation only</option>
                    </Select>
                  </label>
                  <label><Label htmlFor="edit-starts">Opens at</Label><Input id="edit-starts" type="datetime-local" value={startsAt} onChange={(event) => setStartsAt(event.target.value)} className="mt-1" /></label>
                  <label><Label htmlFor="edit-ends">Closes at</Label><Input id="edit-ends" type="datetime-local" value={endsAt} onChange={(event) => setEndsAt(event.target.value)} className="mt-1" /></label>
                  <Button type="submit" size="sm" disabled={pending === "metadata"}>Save changes</Button>
                </form>
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
