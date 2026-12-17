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

export interface UniversityItem {
  id: string;
  name: string;
  shortName: string | null;
  city: string | null;
  region: string | null;
  isActive: boolean;
  _count: { colleges: number; departments: number; courses: number; exams: number };
}

export function UniversitiesClient({
  initialItems,
  total,
  page,
  totalPages,
  search,
  status,
  canCreate,
  canEdit,
}: {
  initialItems: UniversityItem[];
  total: number;
  page: number;
  totalPages: number;
  search: string;
  status: string;
  canCreate: boolean;
  canEdit: boolean;
}) {
  const router = useRouter();
  const [showForm, setShowForm] = useState(false);
  const [name, setName] = useState("");
  const [shortName, setShortName] = useState("");
  const [city, setCity] = useState("");
  const [region, setRegion] = useState("");
  const [website, setWebsite] = useState("");
  const [description, setDescription] = useState("");
  const [pending, setPending] = useState(false);

  async function handleCreate(event: React.FormEvent) {
    event.preventDefault();
    setPending(true);
    try {
      await apiFetch("/api/v1/admin/universities", {
        method: "POST",
        body: JSON.stringify({
          name,
          shortName: shortName || null,
          city: city || null,
          region: region || null,
          website: website || null,
          description: description || null,
          isActive: true,
        }),
      });
      toast.success("University created");
      setShowForm(false);
      setName("");
      setShortName("");
      setCity("");
      setRegion("");
      setWebsite("");
      setDescription("");
      router.refresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to create university");
    } finally {
      setPending(false);
    }
  }

  async function handleToggleStatus(item: UniversityItem) {
    if (!window.confirm(`${item.isActive ? "Deactivate" : "Activate"} ${item.name}?`)) return;
    try {
      await apiFetch(`/api/v1/admin/universities/${item.id}/status`, {
        method: "PATCH",
        body: JSON.stringify({ isActive: !item.isActive }),
      });
      toast.success(`University ${item.isActive ? "deactivated" : "activated"}`);
      router.refresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Status update failed");
    }
  }

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-ink-950">Universities</h1>
          <p className="mt-1 text-sm text-ink-600">{total} total universities in your scope.</p>
        </div>
        {canCreate ? (
          <Button onClick={() => setShowForm((prev) => !prev)}>
            {showForm ? "Close form" : "Add university"}
          </Button>
        ) : null}
      </header>

      {showForm && canCreate ? (
        <Card>
          <CardHeader><CardTitle className="text-base">New university</CardTitle></CardHeader>
          <CardContent>
            <form onSubmit={handleCreate} className="grid gap-4 sm:grid-cols-2">
              <label className="block">
                <Label htmlFor="uni-name">Name *</Label>
                <Input id="uni-name" required value={name} onChange={(e) => setName(e.target.value)} className="mt-1" />
              </label>
              <label className="block">
                <Label htmlFor="uni-short">Short name</Label>
                <Input id="uni-short" value={shortName} onChange={(e) => setShortName(e.target.value)} className="mt-1" />
              </label>
              <label className="block">
                <Label htmlFor="uni-city">City</Label>
                <Input id="uni-city" value={city} onChange={(e) => setCity(e.target.value)} className="mt-1" />
              </label>
              <label className="block">
                <Label htmlFor="uni-region">Region</Label>
                <Input id="uni-region" value={region} onChange={(e) => setRegion(e.target.value)} className="mt-1" />
              </label>
              <label className="block sm:col-span-2">
                <Label htmlFor="uni-website">Website</Label>
                <Input id="uni-website" type="url" placeholder="https://..." value={website} onChange={(e) => setWebsite(e.target.value)} className="mt-1" />
              </label>
              <label className="block sm:col-span-2">
                <Label htmlFor="uni-desc">Description</Label>
                <Input id="uni-desc" value={description} onChange={(e) => setDescription(e.target.value)} className="mt-1" />
              </label>
              <div className="sm:col-span-2">
                <Button type="submit" disabled={pending}>{pending ? "Saving…" : "Create university"}</Button>
              </div>
            </form>
          </CardContent>
        </Card>
      ) : null}

      <form method="GET" className="flex flex-wrap items-center gap-3">
        <Input name="search" defaultValue={search} placeholder="Search by name, short name, or city" className="max-w-xs" />
        <select name="status" defaultValue={status} className="h-10 rounded-lg border border-[#d4e2da] bg-white px-3 text-sm">
          <option value="all">All statuses</option>
          <option value="active">Active</option>
          <option value="inactive">Inactive</option>
        </select>
        <Button type="submit" variant="secondary">Filter</Button>
      </form>

      {initialItems.length === 0 ? (
        <Card>
          <CardContent className="p-8 text-center text-sm text-ink-600">
            No universities match your current filters.
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-3">
          {initialItems.map((item) => (
            <Card key={item.id}>
              <CardContent className="flex flex-wrap items-center justify-between gap-4 p-5">
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    {item.shortName ? <Badge variant="brand">{item.shortName}</Badge> : null}
                    <Badge variant={item.isActive ? "brand" : "amber"}>{item.isActive ? "Active" : "Inactive"}</Badge>
                  </div>
                  <h2 className="text-base font-semibold text-ink-950">
                    <Link href={`/admin/universities/${item.id}`} className="hover:text-brand-700">{item.name}</Link>
                  </h2>
                  <p className="text-xs text-ink-600">
                    {[item.city, item.region].filter(Boolean).join(", ") || "Ethiopia"} · {item._count.colleges} colleges · {item._count.departments} departments · {item._count.courses} courses
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <Link href={`/admin/universities/${item.id}`}>
                    <Button variant="secondary" size="sm">Manage</Button>
                  </Link>
                  {canEdit ? (
                    <Button variant="ghost" size="sm" onClick={() => handleToggleStatus(item)}>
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
              <Link href={`/admin/universities?page=${page - 1}&search=${encodeURIComponent(search)}&status=${status}`}>
                <Button variant="secondary" size="sm">Previous</Button>
              </Link>
            ) : null}
            {page < totalPages ? (
              <Link href={`/admin/universities?page=${page + 1}&search=${encodeURIComponent(search)}&status=${status}`}>
                <Button variant="secondary" size="sm">Next</Button>
              </Link>
            ) : null}
          </div>
        </div>
      ) : null}
    </div>
  );
}
