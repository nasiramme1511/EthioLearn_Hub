"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input, Label } from "@/components/ui/input";
import { apiFetch } from "@/lib/utils/api-client";

export function DepartmentDetailClient({
  department,
  canEdit,
  canAssignRoles,
}: {
  department: { id: string; name: string; code: string; description: string | null };
  canEdit: boolean;
  canAssignRoles: boolean;
}) {
  const router = useRouter();
  const [name, setName] = useState(department.name);
  const [code, setCode] = useState(department.code);
  const [description, setDescription] = useState(department.description ?? "");
  const [email, setEmail] = useState("");
  const [roleKey, setRoleKey] = useState<"DEPARTMENT_ADMIN" | "CONTENT_MANAGER">("DEPARTMENT_ADMIN");
  const [saving, setSaving] = useState(false);
  const [assigning, setAssigning] = useState(false);

  async function handleSave(event: React.FormEvent) {
    event.preventDefault();
    setSaving(true);
    try {
      await apiFetch(`/api/v1/admin/departments/${department.id}`, {
        method: "PATCH",
        body: JSON.stringify({ name, code, description: description || null }),
      });
      toast.success("Department updated");
      router.refresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Update failed");
    } finally {
      setSaving(false);
    }
  }

  async function handleAssign(event: React.FormEvent) {
    event.preventDefault();
    setAssigning(true);
    try {
      await apiFetch(`/api/v1/admin/departments/${department.id}/roles`, {
        method: "POST",
        body: JSON.stringify({ email, roleKey }),
      });
      toast.success(`Assigned ${roleKey}`);
      setEmail("");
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
          <CardHeader><CardTitle className="text-base">Edit department</CardTitle></CardHeader>
          <CardContent>
            <form onSubmit={handleSave} className="space-y-3">
              <label className="block">
                <Label htmlFor="dept-edit-name">Name *</Label>
                <Input id="dept-edit-name" required value={name} onChange={(e) => setName(e.target.value)} className="mt-1" />
              </label>
              <label className="block">
                <Label htmlFor="dept-edit-code">Code *</Label>
                <Input id="dept-edit-code" required value={code} onChange={(e) => setCode(e.target.value)} className="mt-1" />
              </label>
              <label className="block">
                <Label htmlFor="dept-edit-desc">Description</Label>
                <Input id="dept-edit-desc" value={description} onChange={(e) => setDescription(e.target.value)} className="mt-1" />
              </label>
              <Button type="submit" disabled={saving}>{saving ? "Saving…" : "Save changes"}</Button>
            </form>
          </CardContent>
        </Card>
      ) : null}

      {canAssignRoles ? (
        <Card>
          <CardHeader><CardTitle className="text-base">Assign department staff</CardTitle></CardHeader>
          <CardContent>
            <form onSubmit={handleAssign} className="space-y-3">
              <label className="block">
                <Label htmlFor="dept-staff-email">User email *</Label>
                <Input id="dept-staff-email" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} className="mt-1" />
              </label>
              <label className="block">
                <Label htmlFor="dept-staff-role">Role</Label>
                <select
                  id="dept-staff-role"
                  value={roleKey}
                  onChange={(e) => setRoleKey(e.target.value as "DEPARTMENT_ADMIN" | "CONTENT_MANAGER")}
                  className="mt-1 h-10 w-full rounded-lg border border-[#d4e2da] bg-white px-3 text-sm"
                >
                  <option value="DEPARTMENT_ADMIN">Department Administrator</option>
                  <option value="CONTENT_MANAGER">Content Manager</option>
                </select>
              </label>
              <Button type="submit" disabled={assigning}>{assigning ? "Assigning…" : "Assign role"}</Button>
            </form>
          </CardContent>
        </Card>
      ) : null}
    </div>
  );
}
