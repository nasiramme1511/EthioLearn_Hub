"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input, Label, Select, Textarea } from "@/components/ui/input";
import { apiFetch } from "@/lib/utils/api-client";

interface QuestionItem {
  id: string;
  text: string;
  type: string;
  difficulty: string;
  status: string;
  points: number;
  version: number;
  updatedAt: string;
  course: { id: string; code: string; title: string; departmentId: string | null; universityId: string };
  topic: { id: string; name: string } | null;
  universityName: string;
  source: { id: string; name: string; kind: string; isVerified: boolean } | null;
  counts: { options: number; examQuestions: number; answers: number };
}

interface CourseOption {
  id: string;
  code: string;
  title: string;
  universityId: string;
  departmentId: string | null;
  universityName: string;
}

const statusVariant: Record<string, "brand" | "amber" | "neutral" | "blue" | "red"> = {
  DRAFT: "neutral",
  PENDING_REVIEW: "amber",
  APPROVED: "blue",
  PUBLISHED: "brand",
  REJECTED: "red",
  ARCHIVED: "red",
};

export function QuestionsClient({
  items,
  courses,
  topics,
  sources,
  total,
  page,
  totalPages,
  filters,
  canWrite,
}: {
  items: QuestionItem[];
  courses: CourseOption[];
  topics: Array<{ id: string; name: string; courseId: string; courseCode: string }>;
  sources: Array<{ id: string; name: string; kind: string; isVerified: boolean; universityId: string | null }>;
  total: number;
  page: number;
  totalPages: number;
  filters: { search: string; status: string; type: string; difficulty: string; courseId: string };
  canWrite: boolean;
}) {
  const router = useRouter();
  const [showForm, setShowForm] = useState(false);
  const [courseId, setCourseId] = useState(courses[0]?.id ?? "");
  const [topicId, setTopicId] = useState("");
  const [type, setType] = useState("SINGLE_CHOICE");
  const [difficulty, setDifficulty] = useState("MEDIUM");
  const [text, setText] = useState("");
  const [points, setPoints] = useState("1");
  const [tags, setTags] = useState("");
  const [explanation, setExplanation] = useState("");
  const [sourceId, setSourceId] = useState("");
  const [academicYear, setAcademicYear] = useState("");
  const [options, setOptions] = useState([
    { text: "", isCorrect: true },
    { text: "", isCorrect: false },
    { text: "", isCorrect: false },
    { text: "", isCorrect: false },
  ]);
  const [correctBoolean, setCorrectBoolean] = useState("true");
  const [correctText, setCorrectText] = useState("");
  const [pending, setPending] = useState(false);

  const filteredTopics = useMemo(() => topics.filter((topic) => topic.courseId === courseId), [topics, courseId]);

  async function handleCreate(event: React.FormEvent) {
    event.preventDefault();
    setPending(true);
    try {
      const isChoice = type === "SINGLE_CHOICE" || type === "MULTIPLE_CHOICE";
      const payload = {
        courseId,
        topicId: topicId || null,
        type,
        difficulty,
        text,
        points: Number(points) || 1,
        tags: tags.split(",").map((tag) => tag.trim()).filter(Boolean),
        sourceId: sourceId || null,
        academicYear: academicYear ? Number(academicYear) : null,
        explanation: explanation || null,
        options: isChoice
          ? options
              .map((option) => ({ text: option.text.trim(), isCorrect: option.isCorrect }))
              .filter((option) => option.text.length > 0)
          : [],
        correctBoolean: type === "TRUE_FALSE" ? correctBoolean === "true" : null,
        correctText: type === "SHORT_ANSWER" ? correctText : null,
      };
      await apiFetch("/api/v1/admin/questions", { method: "POST", body: JSON.stringify(payload) });
      toast.success("Question created as a draft");
      setShowForm(false);
      setText("");
      setTags("");
      setExplanation("");
      setOptions([{ text: "", isCorrect: true }, { text: "", isCorrect: false }, { text: "", isCorrect: false }, { text: "", isCorrect: false }]);
      setCorrectText("");
      router.refresh();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not create the question");
    } finally {
      setPending(false);
    }
  }

  const buildHref = (nextPage: number) => {
    const params = new URLSearchParams();
    if (filters.search) params.set("search", filters.search);
    if (filters.status && filters.status !== "all") params.set("status", filters.status);
    if (filters.type) params.set("type", filters.type);
    if (filters.difficulty) params.set("difficulty", filters.difficulty);
    if (filters.courseId) params.set("courseId", filters.courseId);
    params.set("page", String(nextPage));
    return `/admin/questions?${params.toString()}`;
  };

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-ink-950">Question bank</h1>
          <p className="mt-1 text-sm text-ink-600">{total} questions in your administrative scope.</p>
        </div>
        {canWrite ? (
          <Button onClick={() => setShowForm((previous) => !previous)}>{showForm ? "Close form" : "Add question"}</Button>
        ) : null}
      </header>

      {showForm && canWrite ? (
        <Card>
          <CardHeader><CardTitle className="text-base">New draft question</CardTitle></CardHeader>
          <CardContent>
            <form onSubmit={handleCreate} className="grid gap-3 md:grid-cols-2">
              <label>
                <Label htmlFor="q-course">Course</Label>
                <Select id="q-course" value={courseId} onChange={(event) => { setCourseId(event.target.value); setTopicId(""); }} className="mt-1" required>
                  {courses.map((course) => <option key={course.id} value={course.id}>{course.code} — {course.title}</option>)}
                </Select>
              </label>
              <label>
                <Label htmlFor="q-topic">Topic</Label>
                <Select id="q-topic" value={topicId} onChange={(event) => setTopicId(event.target.value)} className="mt-1">
                  <option value="">No topic</option>
                  {filteredTopics.map((topic) => <option key={topic.id} value={topic.id}>{topic.name}</option>)}
                </Select>
              </label>
              <label>
                <Label htmlFor="q-type">Question type</Label>
                <Select id="q-type" value={type} onChange={(event) => setType(event.target.value)} className="mt-1">
                  <option value="SINGLE_CHOICE">Single choice</option>
                  <option value="MULTIPLE_CHOICE">Multiple select</option>
                  <option value="TRUE_FALSE">True / false</option>
                  <option value="SHORT_ANSWER">Short answer</option>
                </Select>
              </label>
              <label>
                <Label htmlFor="q-difficulty">Difficulty</Label>
                <Select id="q-difficulty" value={difficulty} onChange={(event) => setDifficulty(event.target.value)} className="mt-1">
                  <option value="EASY">Easy</option>
                  <option value="MEDIUM">Medium</option>
                  <option value="HARD">Hard</option>
                </Select>
              </label>
              <label className="md:col-span-2">
                <Label htmlFor="q-text">Question text</Label>
                <Textarea id="q-text" value={text} onChange={(event) => setText(event.target.value)} className="mt-1" required minLength={10} />
              </label>
              <label><Label htmlFor="q-points">Default points</Label><Input id="q-points" type="number" min={1} value={points} onChange={(event) => setPoints(event.target.value)} className="mt-1" /></label>
              <label><Label htmlFor="q-year">Academic year</Label><Input id="q-year" type="number" min={1900} max={2200} value={academicYear} onChange={(event) => setAcademicYear(event.target.value)} className="mt-1" placeholder="Optional" /></label>
              <label>
                <Label htmlFor="q-source">Source / provenance</Label>
                <Select id="q-source" value={sourceId} onChange={(event) => setSourceId(event.target.value)} className="mt-1">
                  <option value="">Unspecified</option>
                  {sources.map((source) => <option key={source.id} value={source.id}>{source.name}{source.isVerified ? " (verified)" : ""}</option>)}
                </Select>
              </label>
              <label><Label htmlFor="q-tags">Tags (comma separated)</Label><Input id="q-tags" value={tags} onChange={(event) => setTags(event.target.value)} className="mt-1" /></label>

              {type === "SINGLE_CHOICE" || type === "MULTIPLE_CHOICE" ? (
                <div className="md:col-span-2">
                  <Label>Answer options</Label>
                  <div className="mt-2 space-y-2">
                    {options.map((option, index) => (
                      <div key={index} className="flex items-center gap-2">
                        <Input
                          aria-label={`Option ${index + 1}`}
                          value={option.text}
                          placeholder={`Option ${String.fromCharCode(65 + index)}`}
                          onChange={(event) => setOptions((previous) => previous.map((item, itemIndex) => itemIndex === index ? { ...item, text: event.target.value } : item))}
                        />
                        <label className="flex shrink-0 items-center gap-1 text-xs font-semibold text-ink-600">
                          <input
                            type={type === "SINGLE_CHOICE" ? "radio" : "checkbox"}
                            checked={option.isCorrect}
                            onChange={(event) => setOptions((previous) => previous.map((item, itemIndex) => {
                              if (type === "SINGLE_CHOICE") return { ...item, isCorrect: itemIndex === index };
                              return itemIndex === index ? { ...item, isCorrect: event.target.checked } : item;
                            }))}
                          />
                          Correct
                        </label>
                      </div>
                    ))}
                  </div>
                </div>
              ) : null}

              {type === "TRUE_FALSE" ? (
                <label>
                  <Label htmlFor="q-boolean">Correct answer</Label>
                  <Select id="q-boolean" value={correctBoolean} onChange={(event) => setCorrectBoolean(event.target.value)} className="mt-1">
                    <option value="true">True</option>
                    <option value="false">False</option>
                  </Select>
                </label>
              ) : null}

              {type === "SHORT_ANSWER" ? (
                <label className="md:col-span-2">
                  <Label htmlFor="q-correct-text">Canonical answer (never shown to students)</Label>
                  <Input id="q-correct-text" value={correctText} onChange={(event) => setCorrectText(event.target.value)} className="mt-1" required />
                </label>
              ) : null}

              <label className="md:col-span-2">
                <Label htmlFor="q-explanation">Explanation</Label>
                <Textarea id="q-explanation" value={explanation} onChange={(event) => setExplanation(event.target.value)} className="mt-1" />
              </label>
              <div className="md:col-span-2"><Button type="submit" disabled={pending}>{pending ? "Creating…" : "Create draft"}</Button></div>
            </form>
          </CardContent>
        </Card>
      ) : null}

      <Card>
        <CardContent className="p-4">
          <form action="/admin/questions" method="get" className="grid gap-3 md:grid-cols-5">
            <label><Label htmlFor="search">Search</Label><Input id="search" name="search" defaultValue={filters.search} className="mt-1" /></label>
            <label>
              <Label htmlFor="status">Status</Label>
              <Select id="status" name="status" defaultValue={filters.status} className="mt-1">
                <option value="all">All</option>
                <option value="draft">Draft</option>
                <option value="pending">Pending review</option>
                <option value="approved">Approved</option>
                <option value="published">Published</option>
                <option value="rejected">Rejected</option>
                <option value="archived">Archived</option>
              </Select>
            </label>
            <label>
              <Label htmlFor="type">Type</Label>
              <Select id="type" name="type" defaultValue={filters.type} className="mt-1">
                <option value="">Any</option>
                <option value="SINGLE_CHOICE">Single choice</option>
                <option value="MULTIPLE_CHOICE">Multiple select</option>
                <option value="TRUE_FALSE">True / false</option>
                <option value="SHORT_ANSWER">Short answer</option>
              </Select>
            </label>
            <label>
              <Label htmlFor="difficulty">Difficulty</Label>
              <Select id="difficulty" name="difficulty" defaultValue={filters.difficulty} className="mt-1">
                <option value="">Any</option>
                <option value="EASY">Easy</option>
                <option value="MEDIUM">Medium</option>
                <option value="HARD">Hard</option>
              </Select>
            </label>
            <label>
              <Label htmlFor="courseId">Course</Label>
              <Select id="courseId" name="courseId" defaultValue={filters.courseId} className="mt-1">
                <option value="">All</option>
                {courses.map((course) => <option key={course.id} value={course.id}>{course.code}</option>)}
              </Select>
            </label>
            <div className="md:col-span-5"><Button type="submit" size="sm">Apply filters</Button></div>
          </form>
        </CardContent>
      </Card>

      <Card>
        <CardContent className="overflow-x-auto p-0">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-[#e2ece6] bg-[#f7faf8] text-xs uppercase tracking-wide text-ink-500">
              <tr>
                <th className="px-4 py-3">Question</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Type</th>
                <th className="px-4 py-3">Course</th>
                <th className="px-4 py-3">Usage</th>
                <th className="px-4 py-3">v</th>
              </tr>
            </thead>
            <tbody>
              {items.length === 0 ? (
                <tr><td colSpan={6} className="px-4 py-10 text-center text-ink-600">No questions match these filters.</td></tr>
              ) : items.map((question) => (
                <tr key={question.id} className="border-b border-[#edf4ef] last:border-0">
                  <td className="max-w-md px-4 py-3">
                    <Link href={`/admin/questions/${question.id}`} className="font-semibold text-brand-700 hover:underline">{question.text}</Link>
                    <p className="mt-0.5 text-xs text-ink-500">{question.topic?.name ?? "General"} · {question.universityName}</p>
                  </td>
                  <td className="px-4 py-3"><Badge variant={statusVariant[question.status] ?? "neutral"}>{question.status.replace("_", " ")}</Badge></td>
                  <td className="px-4 py-3 text-xs">{question.type}<br /><span className="text-ink-500">{question.difficulty}</span></td>
                  <td className="px-4 py-3">{question.course.code}</td>
                  <td className="px-4 py-3 text-xs text-ink-500">{question.counts.options} options · {question.counts.examQuestions} exams</td>
                  <td className="px-4 py-3 text-xs">{question.version}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </CardContent>
      </Card>

      {totalPages > 1 ? (
        <nav className="flex items-center justify-center gap-3" aria-label="Pagination">
          <Link href={buildHref(Math.max(1, page - 1))} aria-disabled={page === 1}><Button variant="secondary" size="sm" disabled={page === 1}>Previous</Button></Link>
          <span className="text-sm text-ink-600">Page {page} of {totalPages}</span>
          <Link href={buildHref(Math.min(totalPages, page + 1))} aria-disabled={page === totalPages}><Button variant="secondary" size="sm" disabled={page === totalPages}>Next</Button></Link>
        </nav>
      ) : null}
    </div>
  );
}
