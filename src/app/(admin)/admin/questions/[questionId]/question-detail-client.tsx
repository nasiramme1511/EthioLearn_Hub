"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input, Label, Select, Textarea } from "@/components/ui/input";
import { apiFetch } from "@/lib/utils/api-client";

interface QuestionOption {
  id: string;
  text: string;
  position: number;
  isCorrect: boolean;
  explanation: string | null;
}

interface QuestionData {
  id: string;
  text: string;
  type: string;
  difficulty: string;
  status: string;
  points: number;
  version: number;
  academicYear: number | null;
  correctText: string | null;
  correctBoolean: boolean | null;
  publishedAt: string | null;
  createdAt: string;
  updatedAt: string;
  course: { id: string; code: string; title: string; departmentId: string | null };
  topic: { id: string; name: string } | null;
  university: { id: string; name: string; shortName: string | null };
  source: { id: string; name: string; kind: string; isVerified: boolean; year: number | null } | null;
  options: QuestionOption[];
  explanations: Array<{
    id: string;
    body: string;
    isApproved: boolean;
    createdAt: string;
    createdBy: { id: string; name: string | null };
  }>;
  tags: string[];
  reviews: Array<{
    id: string;
    decision: string;
    comment: string | null;
    reviewedAt: string;
    reviewer: { id: string; name: string | null; email: string };
  }>;
  exams: Array<{ id: string; title: string; status: string; points: number }>;
}

const statusVariant: Record<string, "brand" | "amber" | "neutral" | "blue" | "red"> = {
  DRAFT: "neutral",
  PENDING_REVIEW: "amber",
  APPROVED: "blue",
  PUBLISHED: "brand",
  REJECTED: "red",
  ARCHIVED: "red",
};

const typeLabel: Record<string, string> = {
  SINGLE_CHOICE: "Single choice",
  MULTIPLE_CHOICE: "Multiple select",
  TRUE_FALSE: "True / false",
  SHORT_ANSWER: "Short answer",
};

export function QuestionDetailClient({
  question,
  topics,
  sources,
  canWrite,
  canReview,
}: {
  question: QuestionData;
  topics: Array<{ id: string; name: string }>;
  sources: Array<{ id: string; name: string; kind: string; isVerified: boolean }>;
  canWrite: boolean;
  canReview: boolean;
}) {
  const router = useRouter();
  const [pending, setPending] = useState<string | null>(null);
  const [editing, setEditing] = useState(false);
  const [text, setText] = useState(question.text);
  const [difficulty, setDifficulty] = useState(question.difficulty);
  const [topicId, setTopicId] = useState(question.topic?.id ?? "");
  const [sourceId, setSourceId] = useState(question.source?.id ?? "");
  const [points, setPoints] = useState(String(question.points));
  const [tags, setTags] = useState(question.tags.join(", "));
  const [correctText, setCorrectText] = useState(question.correctText ?? "");
  const [correctBoolean, setCorrectBoolean] = useState(question.correctBoolean === false ? "false" : "true");
  const [reviewComment, setReviewComment] = useState("");

  const editable = canWrite && question.status !== "PENDING_REVIEW" && question.status !== "ARCHIVED";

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

  async function handleSave(event: React.FormEvent) {
    event.preventDefault();
    const payload: Record<string, unknown> = {
      text,
      difficulty,
      topicId: topicId || null,
      sourceId: sourceId || null,
      points: Number(points) || 1,
      tags: tags.split(",").map((tag) => tag.trim()).filter(Boolean),
    };
    if (question.type === "SHORT_ANSWER") payload.correctText = correctText;
    if (question.type === "TRUE_FALSE") payload.correctBoolean = correctBoolean === "true";
    await run(
      "save",
      () => apiFetch(`/api/v1/admin/questions/${question.id}`, { method: "PATCH", body: JSON.stringify(payload) }),
      "Question updated",
    );
    setEditing(false);
  }

  async function handleAction(action: string) {
    await run(
      action,
      () => apiFetch(`/api/v1/admin/questions/${question.id}/status`, { method: "POST", body: JSON.stringify({ action }) }),
      `Question moved to ${action}`,
    );
  }

  async function handleReview(decision: "APPROVE" | "REJECT" | "REQUEST_CHANGES") {
    await run(
      `review-${decision}`,
      () =>
        apiFetch(`/api/v1/admin/questions/${question.id}/review`, {
          method: "POST",
          body: JSON.stringify({ decision, comment: reviewComment || null }),
        }),
      "Review recorded",
    );
    setReviewComment("");
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <Link href="/admin/questions" className="text-sm font-semibold text-brand-700 hover:underline">
            ← Question bank
          </Link>
          <div className="mt-2 flex flex-wrap items-center gap-2">
            <Badge variant={statusVariant[question.status] ?? "neutral"}>{question.status.replace("_", " ")}</Badge>
            <Badge variant="brand">{question.course.code}</Badge>
            <Badge variant="neutral">{typeLabel[question.type] ?? question.type}</Badge>
            <Badge variant="blue">{question.difficulty}</Badge>
            <Badge>v{question.version}</Badge>
          </div>
          <h1 className="mt-2 max-w-3xl text-xl font-bold leading-snug text-ink-950">{question.text}</h1>
          <p className="mt-1 text-sm text-ink-600">
            {question.university.name} · {question.course.title} · {question.topic?.name ?? "General topic"}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {canWrite && question.status === "DRAFT" ? (
            <Button size="sm" disabled={pending === "submit"} onClick={() => handleAction("submit")}>
              Submit for review
            </Button>
          ) : null}
          {canReview && question.status === "APPROVED" ? (
            <Button size="sm" disabled={pending === "publish"} onClick={() => handleAction("publish")}>
              Publish
            </Button>
          ) : null}
          {canReview && question.status === "PUBLISHED" ? (
            <Button size="sm" variant="secondary" disabled={pending === "unpublish"} onClick={() => handleAction("unpublish")}>
              Unpublish
            </Button>
          ) : null}
          {canWrite && question.status !== "ARCHIVED" ? (
            <Button size="sm" variant="danger" disabled={pending === "archive"} onClick={() => handleAction("archive")}>
              Archive
            </Button>
          ) : null}
          {canWrite && question.status === "ARCHIVED" ? (
            <Button size="sm" variant="secondary" disabled={pending === "restore"} onClick={() => handleAction("restore")}>
              Restore to draft
            </Button>
          ) : null}
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          <Card>
            <CardHeader className="flex items-center justify-between gap-2">
              <CardTitle className="text-base">Content</CardTitle>
              {editable ? (
                <Button size="sm" variant="secondary" onClick={() => setEditing((previous) => !previous)}>
                  {editing ? "Cancel" : "Edit"}
                </Button>
              ) : null}
            </CardHeader>
            <CardContent>
              {!editing ? (
                <div className="space-y-3 text-sm text-ink-700">
                  <p className="whitespace-pre-line">{question.text}</p>
                  {question.options.length > 0 ? (
                    <ol className="space-y-2">
                      {question.options.map((option, index) => (
                        <li
                          key={option.id}
                          className={`rounded-lg border px-3 py-2 ${
                            option.isCorrect ? "border-emerald-300 bg-emerald-50" : "border-[#e2ece6]"
                          }`}
                        >
                          <span className="mr-2 font-semibold text-ink-500">{String.fromCharCode(65 + index)}.</span>
                          {option.text}
                          {option.isCorrect ? <span className="ml-2 text-xs font-semibold text-emerald-700">correct</span> : null}
                        </li>
                      ))}
                    </ol>
                  ) : null}
                  {question.type === "TRUE_FALSE" ? (
                    <p><span className="font-semibold">Correct answer:</span> {String(question.correctBoolean)}</p>
                  ) : null}
                  {question.type === "SHORT_ANSWER" ? (
                    <p><span className="font-semibold">Canonical answer:</span> {question.correctText}</p>
                  ) : null}
                  {question.explanations[0] ? (
                    <div className="rounded-lg bg-[#f7faf8] p-3">
                      <p className="text-xs font-semibold uppercase tracking-wide text-ink-500">Explanation (staff only)</p>
                      <p className="mt-1 whitespace-pre-line">{question.explanations[0].body}</p>
                    </div>
                  ) : null}
                </div>
              ) : (
                <form onSubmit={handleSave} className="grid gap-3">
                  <label>
                    <Label htmlFor="edit-text">Question text</Label>
                    <Textarea id="edit-text" value={text} onChange={(event) => setText(event.target.value)} className="mt-1" required minLength={10} />
                  </label>
                  <div className="grid gap-3 md:grid-cols-2">
                    <label>
                      <Label htmlFor="edit-difficulty">Difficulty</Label>
                      <Select id="edit-difficulty" value={difficulty} onChange={(event) => setDifficulty(event.target.value)} className="mt-1">
                        <option value="EASY">Easy</option>
                        <option value="MEDIUM">Medium</option>
                        <option value="HARD">Hard</option>
                      </Select>
                    </label>
                    <label>
                      <Label htmlFor="edit-topic">Topic</Label>
                      <Select id="edit-topic" value={topicId} onChange={(event) => setTopicId(event.target.value)} className="mt-1">
                        <option value="">No topic</option>
                        {topics.map((topic) => <option key={topic.id} value={topic.id}>{topic.name}</option>)}
                      </Select>
                    </label>
                    <label>
                      <Label htmlFor="edit-points">Default points</Label>
                      <Input id="edit-points" type="number" min={1} value={points} onChange={(event) => setPoints(event.target.value)} className="mt-1" />
                    </label>
                    <label>
                      <Label htmlFor="edit-source">Source</Label>
                      <Select id="edit-source" value={sourceId} onChange={(event) => setSourceId(event.target.value)} className="mt-1">
                        <option value="">Unspecified</option>
                        {sources.map((source) => (
                          <option key={source.id} value={source.id}>{source.name}{source.isVerified ? " (verified)" : ""}</option>
                        ))}
                      </Select>
                    </label>
                  </div>
                  <label>
                    <Label htmlFor="edit-tags">Tags (comma separated)</Label>
                    <Input id="edit-tags" value={tags} onChange={(event) => setTags(event.target.value)} className="mt-1" />
                  </label>
                  {question.type === "TRUE_FALSE" ? (
                    <label>
                      <Label htmlFor="edit-boolean">Correct answer</Label>
                      <Select id="edit-boolean" value={correctBoolean} onChange={(event) => setCorrectBoolean(event.target.value)} className="mt-1">
                        <option value="true">True</option>
                        <option value="false">False</option>
                      </Select>
                    </label>
                  ) : null}
                  {question.type === "SHORT_ANSWER" ? (
                    <label>
                      <Label htmlFor="edit-correct">Canonical answer (never shown to students)</Label>
                      <Input id="edit-correct" value={correctText} onChange={(event) => setCorrectText(event.target.value)} className="mt-1" required />
                    </label>
                  ) : null}
                  <p className="text-xs text-ink-500">
                    Editing an approved or published question returns it to draft so it can be reviewed again. Questions used by
                    published examinations are locked.
                  </p>
                  <div>
                    <Button type="submit" size="sm" disabled={pending === "save"}>{pending === "save" ? "Saving…" : "Save changes"}</Button>
                  </div>
                </form>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader><CardTitle className="text-base">Review history</CardTitle></CardHeader>
            <CardContent className="space-y-3">
              {canReview && question.status === "PENDING_REVIEW" ? (
                <div className="space-y-2 rounded-lg border border-[#e2ece6] p-3">
                  <Label htmlFor="review-comment">Reviewer comment</Label>
                  <Textarea id="review-comment" value={reviewComment} onChange={(event) => setReviewComment(event.target.value)} className="mt-1" />
                  <div className="flex flex-wrap gap-2">
                    <Button size="sm" disabled={pending === "review-APPROVE"} onClick={() => handleReview("APPROVE")}>Approve</Button>
                    <Button size="sm" variant="secondary" disabled={pending === "review-REQUEST_CHANGES"} onClick={() => handleReview("REQUEST_CHANGES")}>Request changes</Button>
                    <Button size="sm" variant="danger" disabled={pending === "review-REJECT"} onClick={() => handleReview("REJECT")}>Reject</Button>
                  </div>
                </div>
              ) : null}
              {question.reviews.length === 0 ? (
                <p className="text-sm text-ink-600">No reviews recorded yet.</p>
              ) : (
                <ul className="space-y-2">
                  {question.reviews.map((review) => (
                    <li key={review.id} className="rounded-lg border border-[#e2ece6] p-3 text-sm">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <Badge variant={review.decision === "APPROVE" ? "brand" : review.decision === "REJECT" ? "red" : "amber"}>
                          {review.decision.replace("_", " ")}
                        </Badge>
                        <span className="text-xs text-ink-500">
                          {new Date(review.reviewedAt).toLocaleString()} · {review.reviewer.name ?? review.reviewer.email}
                        </span>
                      </div>
                      {review.comment ? <p className="mt-2 text-ink-700">{review.comment}</p> : null}
                    </li>
                  ))}
                </ul>
              )}
            </CardContent>
          </Card>
        </div>

        <div className="space-y-6">
          <Card>
            <CardHeader><CardTitle className="text-base">Provenance</CardTitle></CardHeader>
            <CardContent className="space-y-2 text-sm text-ink-700">
              <p><span className="font-semibold">Source:</span> {question.source?.name ?? "Unspecified"}</p>
              {question.source ? (
                <p><span className="font-semibold">Source kind:</span> {question.source.kind}{question.source.isVerified ? " · verified" : " · unverified"}</p>
              ) : null}
              <p><span className="font-semibold">Academic year:</span> {question.academicYear ?? "Not set"}</p>
              <p><span className="font-semibold">Tags:</span> {question.tags.length > 0 ? question.tags.join(", ") : "None"}</p>
              <p><span className="font-semibold">Published:</span> {question.publishedAt ? new Date(question.publishedAt).toLocaleString() : "Not published"}</p>
              <p><span className="font-semibold">Updated:</span> {new Date(question.updatedAt).toLocaleString()}</p>
              {question.source && !question.source.isVerified ? (
                <p className="rounded-lg bg-amber-50 p-2 text-xs text-amber-900">
                  Unverified source: this question is original practice content, not an official paper.
                </p>
              ) : null}
            </CardContent>
          </Card>

          <Card>
            <CardHeader><CardTitle className="text-base">Used in examinations</CardTitle></CardHeader>
            <CardContent className="space-y-2 text-sm">
              {question.exams.length === 0 ? (
                <p className="text-ink-600">Not linked to any examination yet.</p>
              ) : (
                question.exams.map((exam) => (
                  <Link
                    key={exam.id}
                    href={`/admin/exams/${exam.id}`}
                    className="block rounded-lg border border-[#e2ece6] px-3 py-2 hover:bg-brand-50"
                  >
                    <span className="font-medium text-brand-700">{exam.title}</span>
                    <span className="ml-2 text-xs text-ink-500">{exam.status} · {exam.points} marks</span>
                  </Link>
                ))
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
