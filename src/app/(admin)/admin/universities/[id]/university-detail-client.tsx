"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input, Label } from "@/components/ui/input";
import { apiFetch } from "@/lib/utils/api-client";

export function UniversityDetailClient({
  university,
  canEdit,
  canAssignAdmin,
}: {
  university: {
    id: string;
    name: string;
    shortName: string | null;
    description: string | null;
    city: string | null;
    region: string | null;
    website: string | null;
  };
  canEdit: boolean;
  canAssignAdmin: boolean;
}) {
  const router = useRouter();
  const [name, setName] = useState(university.name);
  const [shortName, setShortName] = useState(university.shortName ?? "");
  const [city, setCity] = useState(university.city ?? "");
  const [region, setRegion] = useState(university.region ?? "");
  const [website, setWebsite] = useState(university.website ?? "");
  const [description, setDescription] = useState(university.description ?? "");
  const [adminEmail, setAdminEmail] = useState("");
  const [saving, setSaving] = useState(false);
  const [assigning, setAssigning] = useState(false);

  async function handleSave(event: React.FormEvent) {
    event.preventDefault();
    setSaving(true);
    try {
      await apiFetch(`/api/v1/admin/universities/${university.id}`, {
        method: "PATCH",
        body: JSON.stringify({
          name,
          shortName: shortName || null,
          city: city || null,
          region: region || null,
          website: website || null,
          description: description || null,
        }),
      });
      toast.success("University updated");
      router.refresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Update failed");
    } finally {
      setSaving(false);
    }
  }

  async function handleAssignAdmin(event: React.FormEvent) {
    event.preventDefault();
    setAssigning(true);
    try {
      await apiFetch(`/api/v1/admin/universities/${university.id}/admins`, {
        method: "POST",
        body: JSON.stringify({ email: adminEmail }),
      });
      toast.success("University administrator assigned");
      setAdminEmail("");
      router.refresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Assignment failed");
    } finally {
      setAssigning(false);
    }
  }

  return (
    <div className="grid gap-6 lg:grid-cols-2">
      {canEdit ? (
        <Card>
          <CardHeader><CardTitle className="text-base">Edit university details</CardTitle></CardHeader>
          <CardContent>
            <form onSubmit={handleSave} className="space-y-3">
              <label className="block">
                <Label htmlFor="edit-name">Name *</Label>
                <Input id="edit-name" required value={name} onChange={(e) => setName(e.target.value)} className="mt-1" />
              </label>
              <label className="block">
                <Label htmlFor="edit-short">Short name</Label>
                <Input id="edit-short" value={shortName} onChange={(e) => setShortName(e.target.value)} className="mt-1" />
              </label>
              <div className="grid gap-3 sm:grid-cols-2">
                <label className="block">
                  <Label htmlFor="edit-city">City</Label>
                  <Input id="edit-city" value={city} onChange={(e) => setCity(e.target.value)} className="mt-1" />
                </label>
                <label className="block">
                  <Label htmlFor="edit-region">Region</Label>
                  <Input id="edit-region" value={region} onChange={(e) => setRegion(e.target.value)} className="mt-1" />
                </label>
              </div>
              <label className="block">
                <Label htmlFor="edit-web">Website</Label>
                <Input id="edit-web" type="url" value={website} onChange={(e) => setWebsite(e.target.value)} className="mt-1" />
              </label>
              <label className="block">
                <Label htmlFor="edit-desc">Description</Label>
                <Input id="edit-desc" value={description} onChange={(e) => setDescription(e.target.value)} className="mt-1" />
              </label>
              <Button type="submit" disabled={saving}>{saving ? "Saving…" : "Save changes"}</Button>
            </form>
          </CardContent>
        </Card>
      ) : null}

      {canAssignAdmin ? (
        <Card>
          <CardHeader><CardTitle className="text-base">Assign university administrator</CardTitle></CardHeader>
          <CardContent>
            <form onSubmit={handleAssignAdmin} className="space-y-3">
              <label className="block">
                <Label htmlFor="admin-email">User email *</Label>
                <Input
                  id="admin-email"
                  type="email"
                  required
                  placeholder="admin@university.edu.et"
                  value={adminEmail}
                  onChange={(e) => setAdminEmail(e.target.value)}
                  className="mt-1"
                />
              </label>
              <Button type="submit" disabled={assigning}>
                {assigning ? "Assigning…" : "Assign UNIVERSITY_ADMIN"}
              </Button>
            </form>
          </CardContent>
        </Card>
      ) : null}
    </div>
  );
}
