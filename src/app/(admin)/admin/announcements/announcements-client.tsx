"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input, Label } from "@/components/ui/input";
import { apiFetch } from "@/lib/utils/api-client";

export function AnnouncementsClient({
  items,
  universities,
  isGlobal,
  canCreate,
}: {
  items: Array<{
    id: string;
    description: string;
    createdAt: string | Date;
    actor: { name: string | null; email: string } | null;
    university: { name: string; shortName: string | null } | null;
  }>;
  universities: Array<{ id: string; name: string }>;
  isGlobal: boolean;
  canCreate: boolean;
}) {
  const router = useRouter();
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [type, setType] = useState("INFO");
  const [universityId, setUniversityId] = useState(isGlobal ? "" : (universities[0]?.id ?? ""));
  const [pending, setPending] = useState(false);

  async function handlePublish(event: React.FormEvent) {
    event.preventDefault();
    setPending(true);
    try {
      const res = await apiFetch<{ recipientCount: number }>("/api/v1/admin/announcements", {
        method: "POST",
        body: JSON.stringify({
          title,
          body,
          type,
          universityId: universityId || null,
        }),
      });
      toast.success(`Announcement sent to ${res.recipientCount} active users`);
      setTitle("");
      setBody("");
      router.refresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to publish announcement");
    } finally {
      setPending(false);
    }
  }

  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-2xl font-bold text-ink-950">Announcements</h1>
        <p className="mt-1 text-sm text-ink-600">Broadcast notices to students and staff within your scope.</p>
      </header>

      {canCreate ? (
        <Card>
          <CardHeader><CardTitle className="text-base">New announcement</CardTitle></CardHeader>
          <CardContent>
            <form onSubmit={handlePublish} className="grid gap-4 sm:grid-cols-2">
              <label className="block">
                <Label htmlFor="ann-title">Title *</Label>
                <Input id="ann-title" required value={title} onChange={(e) => setTitle(e.target.value)} className="mt-1" />
              </label>
              <label className="block">
                <Label htmlFor="ann-type">Type</Label>
                <select id="ann-type" value={type} onChange={(e) => setType(e.target.value)} className="mt-1 h-10 w-full rounded-lg border border-[#d4e2da] bg-white px-3 text-sm">
                  <option value="INFO">Info</option>
                  <option value="WARNING">Warning</option>
                  <option value="EXAM_REMINDER">Exam Reminder</option>
                  <option value="SYSTEM">System</option>
                </select>
              </label>
              <label className="block sm:col-span-2">
                <Label htmlFor="ann-uni">Audience</Label>
                <select id="ann-uni" value={universityId} onChange={(e) => setUniversityId(e.target.value)} className="mt-1 h-10 w-full rounded-lg border border-[#d4e2da] bg-white px-3 text-sm">
                  {isGlobal ? <option value="">All universities (Platform-wide)</option> : null}
                  {universities.map((u) => <option key={u.id} value={u.id}>{u.name}</option>)}
                </select>
              </label>
              <label className="block sm:col-span-2">
                <Label htmlFor="ann-body">Message *</Label>
                <Input id="ann-body" required value={body} onChange={(e) => setBody(e.target.value)} className="mt-1" />
              </label>
              <div className="sm:col-span-2">
                <Button type="submit" disabled={pending}>{pending ? "Publishing…" : "Publish announcement"}</Button>
              </div>
            </form>
          </CardContent>
        </Card>
      ) : null}

      <Card>
        <CardHeader><CardTitle className="text-base">Published announcements</CardTitle></CardHeader>
        <CardContent className="space-y-3">
          {items.length === 0 ? (
            <p className="text-sm text-ink-600">No announcements published yet.</p>
          ) : items.map((item) => (
            <div key={item.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#e2ece6] p-3 text-sm">
              <div>
                <div className="flex items-center gap-2">
                  <Badge variant="brand">{item.university?.shortName ?? item.university?.name ?? "Global"}</Badge>
                  <span className="font-medium text-ink-950">{item.description}</span>
                </div>
                <p className="mt-1 text-xs text-ink-600">By {item.actor?.email ?? "System"}</p>
              </div>
              <span className="text-xs text-ink-500">{new Date(item.createdAt).toLocaleString()}</span>
            </div>
          ))}
        </CardContent>
      </Card>
    </div>
  );
}
