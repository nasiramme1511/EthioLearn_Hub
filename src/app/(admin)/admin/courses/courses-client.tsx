"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input, Label } from "@/components/ui/input";
import { apiFetch } from "@/lib/utils/api-client";

export interface CourseItem {
  id: string;
  code: string;
  title: string;
  creditHours: number;
  category: string;
  isActive: boolean;
  university: { id: string; name: string; shortName: string | null };
  department: { id: string; name: string; code: string } | null;
  _count: { topics: number; questions: number; exams: number };
}

export function CoursesClient({
  items,
  departments,
  total,
  page,
  totalPages,
  search,
  status,
  departmentId,
  category,
  canWrite,
  canPublish,
}: {
  items: CourseItem[];
  departments: Array<{ id: string; universityId: string; name: string; code: string; universityName: string }>;
  total: number;
  page: number;
  totalPages: number;
  search: string;
  status: string;
  departmentId: string;
  category: string;
  canWrite: boolean;
  canPublish: boolean;
}) {
  const router = useRouter();
  const [showForm, setShowForm] = useState(false);
  const [selectedDeptId, setSelectedDeptId] = useState(departments[0]?.id ?? "");
  const [code, setCode] = useState("");
  const [title, setTitle] = useState("");
  const [creditHours, setCreditHours] = useState("3");
  const [selectedCategory, setSelectedCategory] = useState<"EXIT" | "ENTRANCE" | "FRESHMAN">("EXIT");
  const [description, setDescription] = useState("");
  const [pending, setPending] = useState(false);

  async function handleCreate(event: React.FormEvent) {
    event.preventDefault();
    const dept = departments.find((d) => d.id === selectedDeptId);
    if (!dept) return;
    setPending(true);
    try {
      await apiFetch("/api/v1/admin/courses", {
        method: "POST",
        body: JSON.stringify({
          universityId: dept.universityId,
          departmentId: dept.id,
          code,
          title,
          creditHours: Number(creditHours) || 3,
          category: selectedCategory,
          isFreshman: selectedCategory === "FRESHMAN",
          description: description || null,
          isActive: true,
        }),
      });
      toast.success("Course created");
      setShowForm(false);
      setCode("");
      setTitle("");
      setDescription("");
      router.refresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to create course");
    } finally {
      setPending(false);
    }
  }

  async function handleToggle(item: CourseItem) {
    if (!window.confirm(`${item.isActive ? "Unpublish/Deactivate" : "Activate"} ${item.code}?`)) return;
    try {
      await apiFetch(`/api/v1/admin/courses/${item.id}/status`, {
        method: "PATCH",
        body: JSON.stringify({ isActive: !item.isActive }),
      });
      toast.success(`Course ${item.isActive ? "deactivated" : "activated"}`);
      router.refresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Status update failed");
    }
  }

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-ink-950">Courses</h1>
          <p className="mt-1 text-sm text-ink-600">{total} courses in your scope.</p>
        </div>
        {canWrite ? (
          <Button onClick={() => setShowForm((prev) => !prev)}>
            {showForm ? "Close form" : "Add course"}
          </Button>
        ) : null}
      </header>

      {showForm && canWrite ? (
        <Card>
          <CardHeader><CardTitle className="text-base">New course</CardTitle></CardHeader>
          <CardContent>
            <form onSubmit={handleCreate} className="grid gap-4 sm:grid-cols-2">
              <label className="block sm:col-span-2">
                <Label htmlFor="course-dept">Department *</Label>
                <select
                  id="course-dept"
                  required
                  value={selectedDeptId}
                  onChange={(e) => setSelectedDeptId(e.target.value)}
                  className="mt-1 h-10 w-full rounded-lg border border-[#d4e2da] bg-white px-3 text-sm"
                >
                  {departments.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.universityName} — {d.code} ({d.name})
                    </option>
                  ))}
                </select>
              </label>
              <label className="block">
                <Label htmlFor="course-code">Course code *</Label>
                <Input id="course-code" required placeholder="COSC3011" value={code} onChange={(e) => setCode(e.target.value)} className="mt-1" />
              </label>
              <label className="block">
                <Label htmlFor="course-title">Title *</Label>
                <Input id="course-title" required value={title} onChange={(e) => setTitle(e.target.value)} className="mt-1" />
              </label>
              <label className="block">
                <Label htmlFor="course-cat">Category</Label>
                <select
                  id="course-cat"
                  value={selectedCategory}
                  onChange={(e) => setSelectedCategory(e.target.value as "EXIT" | "ENTRANCE" | "FRESHMAN")}
                  className="mt-1 h-10 w-full rounded-lg border border-[#d4e2da] bg-white px-3 text-sm"
                >
                  <option value="EXIT">Exit</option>
                  <option value="FRESHMAN">Freshman</option>
                  <option value="ENTRANCE">Entrance</option>
                </select>
              </label>
              <label className="block">
                <Label htmlFor="course-cr">Credit hours</Label>
                <Input id="course-cr" type="number" min={1} max={12} value={creditHours} onChange={(e) => setCreditHours(e.target.value)} className="mt-1" />
              </label>
              <label className="block sm:col-span-2">
                <Label htmlFor="course-desc">Description</Label>
                <Input id="course-desc" value={description} onChange={(e) => setDescription(e.target.value)} className="mt-1" />
              </label>
              <div className="sm:col-span-2">
                <Button type="submit" disabled={pending}>{pending ? "Saving…" : "Create course"}</Button>
              </div>
            </form>
          </CardContent>
        </Card>
      ) : null}

      <form method="GET" className="flex flex-wrap items-center gap-3">
        <Input name="search" defaultValue={search} placeholder="Search by code or title" className="max-w-xs" />
        <select name="departmentId" defaultValue={departmentId} className="h-10 rounded-lg border border-[#d4e2da] bg-white px-3 text-sm">
          <option value="">All departments</option>
          {departments.map((d) => (
            <option key={d.id} value={d.id}>{d.code} — {d.name}</option>
          ))}
        </select>
        <select name="category" defaultValue={category} className="h-10 rounded-lg border border-[#d4e2da] bg-white px-3 text-sm">
          <option value="">All categories</option>
          <option value="EXIT">Exit</option>
          <option value="FRESHMAN">Freshman</option>
          <option value="ENTRANCE">Entrance</option>
        </select>
        <select name="status" defaultValue={status} className="h-10 rounded-lg border border-[#d4e2da] bg-white px-3 text-sm">
          <option value="all">All statuses</option>
          <option value="active">Active</option>
          <option value="inactive">Inactive</option>
        </select>
        <Button type="submit" variant="secondary">Filter</Button>
      </form>

      {items.length === 0 ? (
        <Card><CardContent className="p-8 text-center text-sm text-ink-600">No courses found.</CardContent></Card>
      ) : (
        <div className="space-y-3">
          {items.map((item) => (
            <Card key={item.id}>
              <CardContent className="flex flex-wrap items-center justify-between gap-4 p-5">
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge variant="brand">{item.code}</Badge>
                    <Badge variant="neutral">{item.category}</Badge>
                    <Badge variant={item.isActive ? "brand" : "amber"}>{item.isActive ? "Active" : "Inactive"}</Badge>
                  </div>
                  <h2 className="text-base font-semibold text-ink-950">
                    <Link href={`/admin/courses/${item.id}`} className="hover:text-brand-700">{item.title}</Link>
                  </h2>
                  <p className="text-xs text-ink-600">
                    {item.university.name} {item.department ? `· ${item.department.code}` : ""} · {item.creditHours} cr · {item._count.topics} topics · {item._count.questions} questions
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <Link href={`/admin/courses/${item.id}`}>
                    <Button variant="secondary" size="sm">View topics</Button>
                  </Link>
                  {canPublish ? (
                    <Button variant="ghost" size="sm" onClick={() => handleToggle(item)}>
                      {item.isActive ? "Deactivate" : "Activate"}
                    </Button>
                  ) : null}
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {totalPages > 1 ? (
        <div className="flex items-center justify-between text-sm text-ink-600">
          <span>Page {page} of {totalPages}</span>
          <div className="flex gap-2">
            {page > 1 ? (
              <Link href={`/admin/courses?page=${page - 1}&search=${encodeURIComponent(search)}&status=${status}&departmentId=${departmentId}&category=${category}`}>
                <Button variant="secondary" size="sm">Previous</Button>
              </Link>
            ) : null}
            {page < totalPages ? (
              <Link href={`/admin/courses?page=${page + 1}&search=${encodeURIComponent(search)}&status=${status}&departmentId=${departmentId}&category=${category}`}>
                <Button variant="secondary" size="sm">Next</Button>
              </Link>
            ) : null}
          </div>
        </div>
      ) : null}
    </div>
  );
}
