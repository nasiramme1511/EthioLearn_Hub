"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input, Label } from "@/components/ui/input";
import { apiFetch } from "@/lib/utils/api-client";

export function SettingsClient({
  items,
}: {
  items: Array<{
    id: string;
    key: string;
    type: string;
    value: string;
    description: string | null;
    updatedAt: string | Date;
  }>;
}) {
  const router = useRouter();
  const [key, setKey] = useState("");
  const [type, setType] = useState("STRING");
  const [value, setValue] = useState("");
  const [description, setDescription] = useState("");
  const [pending, setPending] = useState(false);

  async function handleSave(event: React.FormEvent) {
    event.preventDefault();
    setPending(true);
    try {
      await apiFetch("/api/v1/admin/settings", {
        method: "PUT",
        body: JSON.stringify({ key, type, value, description: description || null }),
      });
      toast.success("Platform setting saved");
      setKey("");
      setValue("");
      setDescription("");
      router.refresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to save setting");
    } finally {
      setPending(false);
    }
  }

  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-2xl font-bold text-ink-950">Platform Settings</h1>
        <p className="mt-1 text-sm text-ink-600">Central administrator configuration stored in PostgreSQL.</p>
      </header>

      <Card>
        <CardHeader><CardTitle className="text-base">Add or update setting</CardTitle></CardHeader>
        <CardContent>
          <form onSubmit={handleSave} className="grid gap-4 sm:grid-cols-2">
            <label className="block">
              <Label htmlFor="set-key">Key *</Label>
              <Input id="set-key" required placeholder="platform.maintenance_mode" value={key} onChange={(e) => setKey(e.target.value)} className="mt-1" />
            </label>
            <label className="block">
              <Label htmlFor="set-type">Type</Label>
              <select id="set-type" value={type} onChange={(e) => setType(e.target.value)} className="mt-1 h-10 w-full rounded-lg border border-[#d4e2da] bg-white px-3 text-sm">
                <option value="STRING">STRING</option>
                <option value="BOOLEAN">BOOLEAN</option>
                <option value="NUMBER">NUMBER</option>
                <option value="JSON">JSON</option>
              </select>
            </label>
            <label className="block">
              <Label htmlFor="set-val">Value *</Label>
              <Input id="set-val" required value={value} onChange={(e) => setValue(e.target.value)} className="mt-1" />
            </label>
            <label className="block">
              <Label htmlFor="set-desc">Description</Label>
              <Input id="set-desc" value={description} onChange={(e) => setDescription(e.target.value)} className="mt-1" />
            </label>
            <div className="sm:col-span-2">
              <Button type="submit" disabled={pending}>{pending ? "Saving…" : "Save setting"}</Button>
            </div>
          </form>
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle className="text-base">Configured settings</CardTitle></CardHeader>
        <CardContent className="space-y-2">
          {items.length === 0 ? (
            <p className="text-sm text-ink-600">No platform settings configured yet.</p>
          ) : items.map((s) => (
            <div key={s.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#e2ece6] p-3 text-sm">
              <div>
                <div className="flex items-center gap-2">
                  <code className="font-semibold text-ink-950">{s.key}</code>
                  <Badge variant="neutral">{s.type}</Badge>
                </div>
                {s.description ? <p className="text-xs text-ink-600">{s.description}</p> : null}
              </div>
              <code className="rounded bg-brand-50 px-2 py-1 text-xs text-brand-900">{s.value}</code>
            </div>
          ))}
        </CardContent>
      </Card>
    </div>
  );
}
