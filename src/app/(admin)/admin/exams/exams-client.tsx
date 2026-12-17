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

interface ExamItem {
  id: string;
  title: string;
  status: string;
  category: string;
  durationMinutes: number;
  questionCount: number;
  totalMarks: number;
  isPremium: boolean;
  accessPolicy: string;
  updatedAt: string;
  universityName: string;
  course: { id: string; code: string; title: string };
  department: { name: string; college: string | null } | null;
}

interface CourseOption {
  id: string;
  universityId: string;
  departmentId: string | null;
  code: string;
  title: string;
  universityName: string;
}

const statusVariant: Record<string, "brand" | "amber" | "neutral" | "blue" | "red"> = {
  DRAFT: "neutral",
  PENDING_REVIEW: "amber",
  PUBLISHED: "brand",
  ARCHIVED: "red",
};

function labelStatus(status: string) {
  return status.replace("_", " ").toLowerCase().replace(/^\w/, (character) => character.toUpperCase());
}

export function ExamsClient({
  items,
  courses,
  years,
  total,
  page,
  totalPages,
  search,
  status,
  courseId,
  canWrite,
}: {
  items: ExamItem[];
  courses: CourseOption[];
  years: Array<{ id: string; year: number; label: string; universityId: string | null }>;
  total: number;
  page: number;
  totalPages: number;
  search: string;
  status: string;
  courseId: string;
  canWrite: boolean;
}) {
  const router = useRouter();
  const [showForm, setShowForm] = useState(false);
  const [course, setCourse] = useState(courses[0]?.id ?? "");
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [instructions, setInstructions] = useState("");
  const [durationMinutes, setDurationMinutes] = useState("45");
  const [category, setCategory] = useState("EXIT");
  const [passMark, setPassMark] = useState("50");
  const [accessPolicy, setAccessPolicy] = useState("PUBLIC");
  const [academicYearId, setAcademicYearId] = useState("");
  const [startsAt, setStartsAt] = useState("");
  const [endsAt, setEndsAt] = useState("");
  const [pending, setPending] = useState(false);

  async function handleCreate(event: React.FormEvent) {
    event.preventDefault();
    const selectedCourse = courses.find((item) => item.id === course);
    if (!selectedCourse) {
      toast.error("Select a course first");
      return;
    }
    setPending(true);
    try {
      await apiFetch("/api/v1/admin/exams", {
        method: "POST",
        body: JSON.stringify({
          universityId: selectedCourse.universityId,
          departmentId: selectedCourse.departmentId,
          courseId: selectedCourse.id,
          academicYearId: academicYearId || null,
          category,
          title,
          description: description || null,
          instructions: instructions || null,
          durationMinutes: Number(durationMinutes) || 45,
          passMarkPercent: passMark === "" ? null : Number(passMark),
          isPremium: false,
          accessPolicy,
          startsAt: startsAt ? new Date(startsAt).toISOString() : null,
          endsAt: endsAt ? new Date(endsAt).toISOString() : null,
        }),
      });
      toast.success("Examination created as a draft");
      setShowForm(false);
      setTitle("");
      setDescription("");
      setInstructions("");
      router.refresh();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not create the examination");
    } finally {
      setPending(false);
    }
  }

  const buildHref = (nextPage: number) => {
    const params = new URLSearchParams();
    if (search) params.set("search", search);
    if (status && status !== "all") params.set("status", status);
    if (courseId) params.set("courseId", courseId);
    params.set("page", String(nextPage));
    return `/admin/exams?${params.toString()}`;
  };

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-ink-950">Examinations</h1>
          <p className="mt-1 text-sm text-ink-600">{total} examinations in your administrative scope.</p>
        </div>
        {canWrite ? (
          <Button onClick={() => setShowForm((previous) => !previous)}>
            {showForm ? "Close form" : "Create examination"}
          </Button>
        ) : null}
      </header>

      {showForm && canWrite ? (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">New draft examination</CardTitle>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleCreate} className="grid gap-3 md:grid-cols-2">
              <label>
                <Label htmlFor="exam-course">Course</Label>
                <Select id="exam-course" value={course} onChange={(event) => setCourse(event.target.value)} className="mt-1" required>
                  {courses.map((item) => (
                    <option key={item.id} value={item.id}>{item.code} — {item.title} ({item.universityName})</option>
                  ))}
                </Select>
              </label>
              <label>
                <Label htmlFor="exam-title">Title</Label>
                <Input id="exam-title" value={title} onChange={(event) => setTitle(event.target.value)} className="mt-1" required minLength={4} />
              </label>
              <label>
                <Label htmlFor="exam-category">Exam type</Label>
                <Select id="exam-category" value={category} onChange={(event) => setCategory(event.target.value)} className="mt-1">
                  <option value="EXIT">Exit</option>
                  <option value="ENTRANCE">Entrance</option>
                  <option value="FRESHMAN">Freshman</option>
                </Select>
              </label>
              <label>
                <Label htmlFor="exam-year">Academic year</Label>
                <Select id="exam-year" value={academicYearId} onChange={(event) => setAcademicYearId(event.target.value)} className="mt-1">
                  <option value="">Not specified</option>
                  {years.map((item) => <option key={item.id} value={item.id}>{item.label}</option>)}
                </Select>
              </label>
              <label>
                <Label htmlFor="exam-duration">Duration (minutes)</Label>
                <Input id="exam-duration" type="number" min={1} max={600} value={durationMinutes} onChange={(event) => setDurationMinutes(event.target.value)} className="mt-1" />
              </label>
              <label>
                <Label htmlFor="exam-pass">Pass mark (%)</Label>
                <Input id="exam-pass" type="number" min={0} max={100} value={passMark} onChange={(event) => setPassMark(event.target.value)} className="mt-1" />
              </label>
              <label>
                <Label htmlFor="exam-access">Access policy</Label>
                <Select id="exam-access" value={accessPolicy} onChange={(event) => setAccessPolicy(event.target.value)} className="mt-1">
                  <option value="PUBLIC">Public</option>
                  <option value="ENROLLED">Enrolled students</option>
                  <option value="SUBSCRIPTION">Premium subscription</option>
                  <option value="INVITE_ONLY">Invitation only</option>
                </Select>
              </label>
              <label>
                <Label htmlFor="exam-starts">Opens at (optional)</Label>
                <Input id="exam-starts" type="datetime-local" value={startsAt} onChange={(event) => setStartsAt(event.target.value)} className="mt-1" />
              </label>
              <label>
                <Label htmlFor="exam-ends">Closes at (optional)</Label>
                <Input id="exam-ends" type="datetime-local" value={endsAt} onChange={(event) => setEndsAt(event.target.value)} className="mt-1" />
              </label>
              <label className="md:col-span-2">
                <Label htmlFor="exam-description">Description</Label>
                <Textarea id="exam-description" value={description} onChange={(event) => setDescription(event.target.value)} className="mt-1" />
              </label>
              <label className="md:col-span-2">
                <Label htmlFor="exam-instructions">Instructions</Label>
                <Textarea id="exam-instructions" value={instructions} onChange={(event) => setInstructions(event.target.value)} className="mt-1" />
              </label>
              <div className="md:col-span-2">
                <Button type="submit" disabled={pending}>{pending ? "Creating…" : "Create draft"}</Button>
              </div>
            </form>
          </CardContent>
        </Card>
      ) : null}

      <Card>
        <CardContent className="p-4">
          <form action="/admin/exams" method="get" className="grid gap-3 md:grid-cols-4">
            <label>
              <Label htmlFor="search">Search</Label>
              <Input id="search" name="search" defaultValue={search} className="mt-1" placeholder="Title, course, university" />
            </label>
            <label>
              <Label htmlFor="status">Status</Label>
              <Select id="status" name="status" defaultValue={status} className="mt-1">
                <option value="all">All statuses</option>
                <option value="draft">Draft</option>
                <option value="pending">Pending review</option>
                <option value="published">Published</option>
                <option value="archived">Archived</option>
              </Select>
            </label>
            <label>
              <Label htmlFor="courseId">Course</Label>
              <Select id="courseId" name="courseId" defaultValue={courseId} className="mt-1">
                <option value="">All courses</option>
                {courses.map((item) => <option key={item.id} value={item.id}>{item.code}</option>)}
              </Select>
            </label>
            <div className="flex items-end"><Button type="submit" className="w-full">Filter</Button></div>
          </form>
        </CardContent>
      </Card>

      <Card>
        <CardContent className="overflow-x-auto p-0">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-[#e2ece6] bg-[#f7faf8] text-xs uppercase tracking-wide text-ink-500">
              <tr>
                <th className="px-4 py-3">Examination</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Course</th>
                <th className="px-4 py-3">Questions</th>
                <th className="px-4 py-3">Marks</th>
                <th className="px-4 py-3">Updated</th>
              </tr>
            </thead>
            <tbody>
              {items.length === 0 ? (
                <tr><td colSpan={6} className="px-4 py-10 text-center text-ink-600">No examinations match these filters.</td></tr>
              ) : items.map((exam) => (
                <tr key={exam.id} className="border-b border-[#edf4ef] last:border-0">
                  <td className="px-4 py-3">
                    <Link href={`/admin/exams/${exam.id}`} className="font-semibold text-brand-700 hover:underline">{exam.title}</Link>
                    <p className="mt-0.5 text-xs text-ink-500">{exam.universityName}{exam.department ? ` · ${exam.department.name}` : ""}</p>
                  </td>
                  <td className="px-4 py-3"><Badge variant={statusVariant[exam.status] ?? "neutral"}>{labelStatus(exam.status)}</Badge></td>
                  <td className="px-4 py-3">{exam.course.code}</td>
                  <td className="px-4 py-3">{exam.questionCount}</td>
                  <td className="px-4 py-3">{exam.totalMarks}</td>
                  <td className="px-4 py-3 text-xs text-ink-500">{new Date(exam.updatedAt).toLocaleDateString()}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </CardContent>
      </Card>

      {totalPages > 1 ? (
        <nav className="flex items-center justify-center gap-3" aria-label="Pagination">
          <Link href={buildHref(Math.max(1, page - 1))} aria-disabled={page === 1}>
            <Button variant="secondary" size="sm" disabled={page === 1}>Previous</Button>
          </Link>
          <span className="text-sm text-ink-600">Page {page} of {totalPages}</span>
          <Link href={buildHref(Math.min(totalPages, page + 1))} aria-disabled={page === totalPages}>
            <Button variant="secondary" size="sm" disabled={page === totalPages}>Next</Button>
          </Link>
        </nav>
      ) : null}
    </div>
  );
}
