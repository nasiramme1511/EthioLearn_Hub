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

export interface TopicItem {
  id: string;
  name: string;
  description: string | null;
  position: number;
  isActive: boolean;
  course: { id: string; code: string; title: string };
  parent: { id: string; name: string } | null;
  _count: { questions: number; children: number };
}

export function TopicsClient({
  items,
  courses,
  total,
  page,
  totalPages,
  search,
  status,
  courseId,
  canWrite,
  canPublish,
}: {
  items: TopicItem[];
  courses: Array<{ id: string; code: string; title: string }>;
  total: number;
  page: number;
  totalPages: number;
  search: string;
  status: string;
  courseId: string;
  canWrite: boolean;
  canPublish: boolean;
}) {
  const router = useRouter();
  const [showForm, setShowForm] = useState(false);
  const [selectedCourseId, setSelectedCourseId] = useState(courseId || courses[0]?.id || "");
  const [name, setName] = useState("");
  const [position, setPosition] = useState("1");
  const [description, setDescription] = useState("");
  const [pending, setPending] = useState(false);

  async function handleCreate(event: React.FormEvent) {
    event.preventDefault();
    setPending(true);
    try {
      await apiFetch("/api/v1/admin/topics", {
        method: "POST",
        body: JSON.stringify({
          courseId: selectedCourseId,
          name,
          position: Number(position) || 0,
          description: description || null,
          isActive: true,
        }),
      });
      toast.success("Topic created");
      setShowForm(false);
      setName("");
      setDescription("");
      router.refresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to create topic");
    } finally {
      setPending(false);
    }
  }

  async function handleToggle(item: TopicItem) {
    if (!window.confirm(`${item.isActive ? "Deactivate" : "Activate"} ${item.name}?`)) return;
    try {
      await apiFetch(`/api/v1/admin/topics/${item.id}/status`, {
        method: "PATCH",
        body: JSON.stringify({ isActive: !item.isActive }),
      });
      toast.success(`Topic ${item.isActive ? "deactivated" : "activated"}`);
      router.refresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Status update failed");
    }
  }

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-ink-950">Topics</h1>
          <p className="mt-1 text-sm text-ink-600">{total} topics in your scope.</p>
        </div>
        {canWrite ? (
          <Button onClick={() => setShowForm((prev) => !prev)}>
            {showForm ? "Close form" : "Add topic"}
          </Button>
        ) : null}
      </header>

      {showForm && canWrite ? (
        <Card>
          <CardHeader><CardTitle className="text-base">New topic</CardTitle></CardHeader>
          <CardContent>
            <form onSubmit={handleCreate} className="grid gap-4 sm:grid-cols-2">
              <label className="block sm:col-span-2">
                <Label htmlFor="topic-course">Course *</Label>
                <select
                  id="topic-course"
                  required
                  value={selectedCourseId}
                  onChange={(e) => setSelectedCourseId(e.target.value)}
                  className="mt-1 h-10 w-full rounded-lg border border-[#d4e2da] bg-white px-3 text-sm"
                >
                  {courses.map((c) => (
                    <option key={c.id} value={c.id}>{c.code} — {c.title}</option>
                  ))}
                </select>
              </label>
              <label className="block">
                <Label htmlFor="topic-name">Topic name *</Label>
                <Input id="topic-name" required value={name} onChange={(e) => setName(e.target.value)} className="mt-1" />
              </label>
              <label className="block">
                <Label htmlFor="topic-pos">Order position</Label>
                <Input id="topic-pos" type="number" min={0} value={position} onChange={(e) => setPosition(e.target.value)} className="mt-1" />
              </label>
              <label className="block sm:col-span-2">
                <Label htmlFor="topic-desc">Description</Label>
                <Input id="topic-desc" value={description} onChange={(e) => setDescription(e.target.value)} className="mt-1" />
              </label>
              <div className="sm:col-span-2">
                <Button type="submit" disabled={pending}>{pending ? "Saving…" : "Create topic"}</Button>
              </div>
            </form>
          </CardContent>
        </Card>
      ) : null}

      <form method="GET" className="flex flex-wrap items-center gap-3">
        <Input name="search" defaultValue={search} placeholder="Search topics" className="max-w-xs" />
        <select name="courseId" defaultValue={courseId} className="h-10 rounded-lg border border-[#d4e2da] bg-white px-3 text-sm">
          <option value="">All courses</option>
          {courses.map((c) => (
            <option key={c.id} value={c.id}>{c.code} — {c.title}</option>
          ))}
        </select>
        <select name="status" defaultValue={status} className="h-10 rounded-lg border border-[#d4e2da] bg-white px-3 text-sm">
          <option value="all">All statuses</option>
          <option value="active">Active</option>
          <option value="inactive">Inactive</option>
        </select>
        <Button type="submit" variant="secondary">Filter</Button>
      </form>

      {items.length === 0 ? (
        <Card><CardContent className="p-8 text-center text-sm text-ink-600">No topics found.</CardContent></Card>
      ) : (
        <div className="space-y-3">
          {items.map((item) => (
            <Card key={item.id}>
              <CardContent className="flex flex-wrap items-center justify-between gap-4 p-5">
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge variant="brand">{item.course.code}</Badge>
                    <Badge variant="neutral">Order #{item.position}</Badge>
                    <Badge variant={item.isActive ? "brand" : "amber"}>{item.isActive ? "Active" : "Inactive"}</Badge>
                  </div>
                  <h2 className="text-base font-semibold text-ink-950">{item.name}</h2>
                  <p className="text-xs text-ink-600">
                    {item.course.title} · {item._count.questions} questions
                    {item.description ? ` · ${item.description}` : ""}
                  </p>
                </div>
                {canPublish ? (
                  <Button variant="ghost" size="sm" onClick={() => handleToggle(item)}>
                    {item.isActive ? "Deactivate" : "Activate"}
                  </Button>
                ) : null}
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
              <Link href={`/admin/topics?page=${page - 1}&search=${encodeURIComponent(search)}&status=${status}&courseId=${courseId}`}>
                <Button variant="secondary" size="sm">Previous</Button>
              </Link>
            ) : null}
            {page < totalPages ? (
              <Link href={`/admin/topics?page=${page + 1}&search=${encodeURIComponent(search)}&status=${status}&courseId=${courseId}`}>
                <Button variant="secondary" size="sm">Next</Button>
              </Link>
            ) : null}
          </div>
        </div>
      ) : null}
    </div>
  );
}
