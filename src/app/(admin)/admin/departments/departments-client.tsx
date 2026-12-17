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

export interface DepartmentItem {
  id: string;
  name: string;
  code: string;
  isActive: boolean;
  university: { id: string; name: string; shortName: string | null };
  college: { id: string; name: string; code: string };
  _count: { programs: number; courses: number; exams: number };
}

export function DepartmentsClient({
  items,
  colleges,
  total,
  page,
  totalPages,
  search,
  status,
  collegeId,
  canCreate,
  canPublish,
}: {
  items: DepartmentItem[];
  colleges: Array<{ id: string; universityId: string; name: string; code: string; universityName: string }>;
  total: number;
  page: number;
  totalPages: number;
  search: string;
  status: string;
  collegeId: string;
  canCreate: boolean;
  canPublish: boolean;
}) {
  const router = useRouter();
  const [showForm, setShowForm] = useState(false);
  const [selectedCollegeId, setSelectedCollegeId] = useState(colleges[0]?.id ?? "");
  const [name, setName] = useState("");
  const [code, setCode] = useState("");
  const [description, setDescription] = useState("");
  const [pending, setPending] = useState(false);

  async function handleCreate(event: React.FormEvent) {
    event.preventDefault();
    const college = colleges.find((c) => c.id === selectedCollegeId);
    if (!college) return;
    setPending(true);
    try {
      await apiFetch("/api/v1/admin/departments", {
        method: "POST",
        body: JSON.stringify({
          universityId: college.universityId,
          collegeId: college.id,
          name,
          code,
          description: description || null,
          isActive: true,
        }),
      });
      toast.success("Department created");
      setShowForm(false);
      setName("");
      setCode("");
      setDescription("");
      router.refresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to create department");
    } finally {
      setPending(false);
    }
  }

  async function handleToggle(item: DepartmentItem) {
    if (!window.confirm(`${item.isActive ? "Deactivate" : "Activate"} ${item.name}?`)) return;
    try {
      await apiFetch(`/api/v1/admin/departments/${item.id}/status`, {
        method: "PATCH",
        body: JSON.stringify({ isActive: !item.isActive }),
      });
      toast.success(`Department ${item.isActive ? "deactivated" : "activated"}`);
      router.refresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Status update failed");
    }
  }

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-ink-950">Departments</h1>
          <p className="mt-1 text-sm text-ink-600">{total} departments in your scope.</p>
        </div>
        {canCreate ? (
          <Button onClick={() => setShowForm((prev) => !prev)}>
            {showForm ? "Close form" : "Add department"}
          </Button>
        ) : null}
      </header>

      {showForm && canCreate ? (
        <Card>
          <CardHeader><CardTitle className="text-base">New department</CardTitle></CardHeader>
          <CardContent>
            <form onSubmit={handleCreate} className="grid gap-4 sm:grid-cols-2">
              <label className="block sm:col-span-2">
                <Label htmlFor="dept-college">College *</Label>
                <select
                  id="dept-college"
                  required
                  value={selectedCollegeId}
                  onChange={(e) => setSelectedCollegeId(e.target.value)}
                  className="mt-1 h-10 w-full rounded-lg border border-[#d4e2da] bg-white px-3 text-sm"
                >
                  {colleges.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.universityName} — {c.code} ({c.name})
                    </option>
                  ))}
                </select>
              </label>
              <label className="block">
                <Label htmlFor="dept-name">Name *</Label>
                <Input id="dept-name" required value={name} onChange={(e) => setName(e.target.value)} className="mt-1" />
              </label>
              <label className="block">
                <Label htmlFor="dept-code">Code *</Label>
                <Input id="dept-code" required placeholder="CS" value={code} onChange={(e) => setCode(e.target.value)} className="mt-1" />
              </label>
              <label className="block sm:col-span-2">
                <Label htmlFor="dept-desc">Description</Label>
                <Input id="dept-desc" value={description} onChange={(e) => setDescription(e.target.value)} className="mt-1" />
              </label>
              <div className="sm:col-span-2">
                <Button type="submit" disabled={pending}>{pending ? "Saving…" : "Create department"}</Button>
              </div>
            </form>
          </CardContent>
        </Card>
      ) : null}

      <form method="GET" className="flex flex-wrap items-center gap-3">
        <Input name="search" defaultValue={search} placeholder="Search by name or code" className="max-w-xs" />
        <select name="collegeId" defaultValue={collegeId} className="h-10 rounded-lg border border-[#d4e2da] bg-white px-3 text-sm">
          <option value="">All colleges</option>
          {colleges.map((c) => (
            <option key={c.id} value={c.id}>{c.code} — {c.name}</option>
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
        <Card><CardContent className="p-8 text-center text-sm text-ink-600">No departments found.</CardContent></Card>
      ) : (
        <div className="space-y-3">
          {items.map((item) => (
            <Card key={item.id}>
              <CardContent className="flex flex-wrap items-center justify-between gap-4 p-5">
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge variant="brand">{item.code}</Badge>
                    <Badge variant="neutral">{item.college.code}</Badge>
                    <Badge variant={item.isActive ? "brand" : "amber"}>{item.isActive ? "Active" : "Inactive"}</Badge>
                  </div>
                  <h2 className="text-base font-semibold text-ink-950">
                    <Link href={`/admin/departments/${item.id}`} className="hover:text-brand-700">{item.name}</Link>
                  </h2>
                  <p className="text-xs text-ink-600">
                    {item.university.name} · {item._count.programs} programs · {item._count.courses} courses · {item._count.exams} exams
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <Link href={`/admin/departments/${item.id}`}>
                    <Button variant="secondary" size="sm">Manage</Button>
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
              <Link href={`/admin/departments?page=${page - 1}&search=${encodeURIComponent(search)}&status=${status}&collegeId=${collegeId}`}>
                <Button variant="secondary" size="sm">Previous</Button>
              </Link>
            ) : null}
            {page < totalPages ? (
              <Link href={`/admin/departments?page=${page + 1}&search=${encodeURIComponent(search)}&status=${status}&collegeId=${collegeId}`}>
                <Button variant="secondary" size="sm">Next</Button>
              </Link>
            ) : null}
          </div>
        </div>
      ) : null}
    </div>
  );
}
