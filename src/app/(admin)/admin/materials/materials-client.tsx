"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input, Label } from "@/components/ui/input";
import { apiFetch } from "@/lib/utils/api-client";

export interface AdminMaterialItem {
  id: string;
  title: string;
  type: string;
  category: string;
  status: string;
  isPremium: boolean;
  university: { id: string; name: string };
  department: { id: string; code: string; name: string } | null;
  course: { id: string; code: string; title: string } | null;
  files: Array<{ id: string; fileName: string; sizeBytes: number; version: number }>;
}

export function AdminMaterialsClient({
  items,
  universities,
  departments,
  courses,
  canWrite,
  canPublish,
}: {
  items: AdminMaterialItem[];
  universities: Array<{ id: string; name: string }>;
  departments: Array<{ id: string; universityId: string; code: string; name: string }>;
  courses: Array<{ id: string; universityId: string; departmentId: string | null; code: string; title: string }>;
  canWrite: boolean;
  canPublish: boolean;
}) {
  const router = useRouter();
  const [showForm, setShowForm] = useState(false);
  const [universityId, setUniversityId] = useState(universities[0]?.id ?? "");
  const [departmentId, setDepartmentId] = useState(departments[0]?.id ?? "");
  const [courseId, setCourseId] = useState("");
  const [title, setTitle] = useState("");
  const [type, setType] = useState("CHAPTER_NOTES");
  const [category, setCategory] = useState("EXIT");
  const [isPremium, setIsPremium] = useState(false);
  const [description, setDescription] = useState("");
  const [pending, setPending] = useState(false);
  const [uploadingId, setUploadingId] = useState<string | null>(null);

  async function handleCreate(event: React.FormEvent) {
    event.preventDefault();
    setPending(true);
    try {
      await apiFetch("/api/v1/admin/materials", {
        method: "POST",
        body: JSON.stringify({
          universityId,
          departmentId: departmentId || null,
          courseId: courseId || null,
          title,
          type,
          category,
          isPremium,
          description: description || null,
        }),
      });
      toast.success("Material created as DRAFT");
      setShowForm(false);
      setTitle("");
      setDescription("");
      router.refresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to create material");
    } finally {
      setPending(false);
    }
  }

  async function handleUpload(materialId: string, file: File | undefined) {
    if (!file) return;
    setUploadingId(materialId);
    try {
      const formData = new FormData();
      formData.append("file", file);
      const response = await fetch(`/api/v1/admin/materials/${materialId}/upload`, {
        method: "POST",
        body: formData,
      });
      const payload = (await response.json().catch(() => null)) as { success?: boolean; error?: { message?: string } } | null;
      if (!response.ok || !payload?.success) {
        throw new Error(payload?.error?.message ?? "Upload failed");
      }
      toast.success("PDF uploaded");
      router.refresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Upload failed");
    } finally {
      setUploadingId(null);
    }
  }

  async function handleStatus(materialId: string, status: "PUBLISHED" | "ARCHIVED") {
    if (!window.confirm(`Set status to ${status}?`)) return;
    try {
      await apiFetch(`/api/v1/admin/materials/${materialId}/status`, {
        method: "PATCH",
        body: JSON.stringify({ status }),
      });
      toast.success(`Material ${status.toLowerCase()}`);
      router.refresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Status update failed");
    }
  }

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-ink-950">Study materials</h1>
          <p className="mt-1 text-sm text-ink-600">Create, upload PDFs, and publish study resources.</p>
        </div>
        {canWrite ? (
          <Button onClick={() => setShowForm((prev) => !prev)}>
            {showForm ? "Close form" : "Add material"}
          </Button>
        ) : null}
      </header>

      {showForm && canWrite ? (
        <Card>
          <CardHeader><CardTitle className="text-base">New study material</CardTitle></CardHeader>
          <CardContent>
            <form onSubmit={handleCreate} className="grid gap-4 sm:grid-cols-2">
              <label className="block">
                <Label htmlFor="mat-uni">University *</Label>
                <select id="mat-uni" required value={universityId} onChange={(e) => setUniversityId(e.target.value)} className="mt-1 h-10 w-full rounded-lg border border-[#d4e2da] bg-white px-3 text-sm">
                  {universities.map((u) => <option key={u.id} value={u.id}>{u.name}</option>)}
                </select>
              </label>
              <label className="block">
                <Label htmlFor="mat-dept">Department</Label>
                <select id="mat-dept" value={departmentId} onChange={(e) => setDepartmentId(e.target.value)} className="mt-1 h-10 w-full rounded-lg border border-[#d4e2da] bg-white px-3 text-sm">
                  <option value="">University-wide</option>
                  {departments.filter((d) => d.universityId === universityId).map((d) => (
                    <option key={d.id} value={d.id}>{d.code} — {d.name}</option>
                  ))}
                </select>
              </label>
              <label className="block">
                <Label htmlFor="mat-course">Course</Label>
                <select id="mat-course" value={courseId} onChange={(e) => setCourseId(e.target.value)} className="mt-1 h-10 w-full rounded-lg border border-[#d4e2da] bg-white px-3 text-sm">
                  <option value="">General</option>
                  {courses.filter((c) => c.universityId === universityId).map((c) => (
                    <option key={c.id} value={c.id}>{c.code} — {c.title}</option>
                  ))}
                </select>
              </label>
              <label className="block">
                <Label htmlFor="mat-title">Title *</Label>
                <Input id="mat-title" required value={title} onChange={(e) => setTitle(e.target.value)} className="mt-1" />
              </label>
              <label className="block">
                <Label htmlFor="mat-type">Type</Label>
                <select id="mat-type" value={type} onChange={(e) => setType(e.target.value)} className="mt-1 h-10 w-full rounded-lg border border-[#d4e2da] bg-white px-3 text-sm">
                  <option value="TEXTBOOK">Textbook</option>
                  <option value="CHAPTER_NOTES">Chapter Notes</option>
                  <option value="LECTURE">Lecture</option>
                  <option value="SUMMARY">Summary</option>
                  <option value="PAST_EXAM">Past Exam</option>
                  <option value="REFERENCE">Reference</option>
                  <option value="OTHER">Other</option>
                </select>
              </label>
              <label className="block">
                <Label htmlFor="mat-cat">Category</Label>
                <select id="mat-cat" value={category} onChange={(e) => setCategory(e.target.value)} className="mt-1 h-10 w-full rounded-lg border border-[#d4e2da] bg-white px-3 text-sm">
                  <option value="EXIT">Exit</option>
                  <option value="FRESHMAN">Freshman</option>
                  <option value="ENTRANCE">Entrance</option>
                </select>
              </label>
              <label className="block sm:col-span-2">
                <Label htmlFor="mat-desc">Description</Label>
                <Input id="mat-desc" value={description} onChange={(e) => setDescription(e.target.value)} className="mt-1" />
              </label>
              <label className="flex items-center gap-2 text-sm sm:col-span-2">
                <input type="checkbox" checked={isPremium} onChange={(e) => setIsPremium(e.target.checked)} />
                Premium-only resource
              </label>
              <div className="sm:col-span-2">
                <Button type="submit" disabled={pending}>{pending ? "Creating…" : "Create material"}</Button>
              </div>
            </form>
          </CardContent>
        </Card>
      ) : null}

      {items.length === 0 ? (
        <Card><CardContent className="p-8 text-center text-sm text-ink-600">No materials in your scope yet.</CardContent></Card>
      ) : (
        <div className="space-y-3">
          {items.map((item) => (
            <Card key={item.id}>
              <CardContent className="flex flex-wrap items-center justify-between gap-4 p-5">
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge variant="brand">{item.type}</Badge>
                    <Badge variant={item.status === "PUBLISHED" ? "brand" : "amber"}>{item.status}</Badge>
                    {item.isPremium ? <Badge variant="amber">Premium</Badge> : <Badge>Free</Badge>}
                  </div>
                  <h2 className="text-base font-semibold text-ink-950">{item.title}</h2>
                  <p className="text-xs text-ink-600">
                    {item.university.name}
                    {item.course ? ` · ${item.course.code}` : ""}
                    {item.files[0] ? ` · PDF v${item.files[0].version} (${item.files[0].fileName})` : " · No PDF uploaded"}
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  {canWrite ? (
                    <label className="cursor-pointer rounded-lg border border-[#d4e2da] bg-white px-3 py-1.5 text-xs font-medium hover:bg-[#f7faf8]">
                      {uploadingId === item.id ? "Uploading…" : "Upload PDF"}
                      <input
                        type="file"
                        accept="application/pdf"
                        className="hidden"
                        disabled={uploadingId === item.id}
                        onChange={(e) => void handleUpload(item.id, e.target.files?.[0])}
                      />
                    </label>
                  ) : null}
                  {canPublish ? (
                    item.status === "PUBLISHED" ? (
                      <Button variant="ghost" size="sm" onClick={() => handleStatus(item.id, "ARCHIVED")}>Archive</Button>
                    ) : (
                      <Button variant="secondary" size="sm" onClick={() => handleStatus(item.id, "PUBLISHED")}>Publish</Button>
                    )
                  ) : null}
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
