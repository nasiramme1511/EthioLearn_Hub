"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { apiFetch } from "@/lib/utils/api-client";

export interface AdminUserItem {
  id: string;
  email: string;
  name: string | null;
  status: string;
  university: { id: string; name: string; shortName: string | null } | null;
  roles: Array<{
    id: string;
    role: { key: string; name: string; isGlobal: boolean };
    university: { shortName: string | null; name: string } | null;
    department: { code: string; name: string } | null;
  }>;
}

export function AdminUsersClient({
  items,
  total,
  search,
  status,
  canWrite,
  isGlobal,
  departmentScoped,
  universities,
  departments,
}: {
  items: AdminUserItem[];
  total: number;
  search: string;
  status: string;
  canWrite: boolean;
  isGlobal: boolean;
  departmentScoped: boolean;
  universities: Array<{ id: string; name: string }>;
  departments: Array<{ id: string; universityId: string; name: string; code: string }>;
}) {
  const router = useRouter();
  const [roleTargetId, setRoleTargetId] = useState<string | null>(null);
  const [roleKey, setRoleKey] = useState("CONTENT_MANAGER");
  const [universityId, setUniversityId] = useState(universities[0]?.id ?? "");
  const [departmentId, setDepartmentId] = useState("");

  async function toggleStatus(user: AdminUserItem) {
    const next = user.status === "SUSPENDED" ? "ACTIVE" : "SUSPENDED";
    if (!window.confirm(`${next === "SUSPENDED" ? "Suspend" : "Restore"} ${user.email}?`)) return;
    try {
      await apiFetch(`/api/v1/admin/users/${user.id}/status`, {
        method: "PATCH",
        body: JSON.stringify({ status: next }),
      });
      toast.success(`User status updated to ${next}`);
      router.refresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Status update failed");
    }
  }

  async function assignRole(userId: string) {
    try {
      await apiFetch(`/api/v1/admin/users/${userId}/roles`, {
        method: "POST",
        body: JSON.stringify({
          roleKey,
          universityId: universityId || null,
          departmentId: departmentId || null,
        }),
      });
      toast.success(`Assigned ${roleKey}`);
      setRoleTargetId(null);
      router.refresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Role assignment failed");
    }
  }

  async function revokeRole(userId: string, userRoleId: string) {
    if (!window.confirm("Revoke this role assignment?")) return;
    try {
      await apiFetch(`/api/v1/admin/users/${userId}/roles`, {
        method: "DELETE",
        body: JSON.stringify({ userRoleId }),
      });
      toast.success("Role revoked");
      router.refresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not revoke role");
    }
  }

  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-2xl font-bold text-ink-950">Users & Roles</h1>
        <p className="mt-1 text-sm text-ink-600">{total} users in your administrative scope.</p>
      </header>

      <form method="GET" className="flex flex-wrap items-center gap-3">
        <Input name="search" defaultValue={search} placeholder="Search by email or name" className="max-w-xs" />
        <select name="status" defaultValue={status} className="h-10 rounded-lg border border-[#d4e2da] bg-white px-3 text-sm">
          <option value="all">All statuses</option>
          <option value="ACTIVE">Active</option>
          <option value="PENDING_VERIFICATION">Pending verification</option>
          <option value="SUSPENDED">Suspended</option>
        </select>
        <Button type="submit" variant="secondary">Filter</Button>
      </form>

      {items.length === 0 ? (
        <Card><CardContent className="p-8 text-center text-sm text-ink-600">No users found.</CardContent></Card>
      ) : (
        <div className="space-y-3">
          {items.map((user) => (
            <Card key={user.id}>
              <CardContent className="space-y-3 p-5">
                <div className="flex flex-wrap items-center justify-between gap-4">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-semibold text-ink-950">{user.name ?? user.email}</span>
                      <Badge variant={user.status === "ACTIVE" ? "brand" : "red"}>{user.status}</Badge>
                    </div>
                    <p className="text-xs text-ink-600">
                      {user.email} {user.university ? `· ${user.university.name}` : ""}
                    </p>
                  </div>
                  {canWrite ? (
                    <div className="flex flex-wrap gap-2">
                      <Button variant="secondary" size="sm" onClick={() => setRoleTargetId(roleTargetId === user.id ? null : user.id)}>
                        Assign role
                      </Button>
                      <Button variant="ghost" size="sm" onClick={() => void toggleStatus(user)}>
                        {user.status === "SUSPENDED" ? "Restore" : "Suspend"}
                      </Button>
                    </div>
                  ) : null}
                </div>

                <div className="flex flex-wrap gap-2">
                  {user.roles.map((r) => (
                    <span key={r.id} className="inline-flex items-center gap-1.5 rounded-full bg-brand-50 px-2.5 py-0.5 text-xs font-medium text-brand-900">
                      {r.role.key}
                      {r.university ? ` (${r.university.shortName ?? r.university.name})` : ""}
                      {r.department ? ` / ${r.department.code}` : ""}
                      {canWrite ? (
                        <button type="button" onClick={() => void revokeRole(user.id, r.id)} className="ml-1 text-red-700 hover:underline">
                          ×
                        </button>
                      ) : null}
                    </span>
                  ))}
                </div>

                {roleTargetId === user.id && canWrite ? (
                  <div className="flex flex-wrap items-center gap-2 rounded-lg border border-[#e2ece6] bg-[#f7faf8] p-3">
                    <select value={roleKey} onChange={(e) => {
                      setRoleKey(e.target.value);
                      if (["UNIVERSITY_ADMIN", "ADMIN", "SUPPORT_AGENT"].includes(e.target.value)) {
                        setDepartmentId("");
                      }
                    }} className="h-9 rounded-md border border-[#d4e2da] bg-white px-2 text-xs">
                      {isGlobal ? <option value="ADMIN">ADMIN</option> : null}
                      {isGlobal ? <option value="SUPPORT_AGENT">SUPPORT_AGENT</option> : null}
                      {!departmentScoped ? <option value="UNIVERSITY_ADMIN">UNIVERSITY_ADMIN</option> : null}
                      <option value="DEPARTMENT_ADMIN">DEPARTMENT_ADMIN</option>
                      <option value="CONTENT_MANAGER">CONTENT_MANAGER</option>
                      <option value="QUESTION_REVIEWER">QUESTION_REVIEWER</option>
                      <option value="EXAM_MANAGER">EXAM_MANAGER</option>
                    </select>
                    <select value={universityId} onChange={(e) => {
                      setUniversityId(e.target.value);
                      setDepartmentId("");
                    }} className="h-9 rounded-md border border-[#d4e2da] bg-white px-2 text-xs">
                      <option value="">No university (global only)</option>
                      {universities.map((u) => <option key={u.id} value={u.id}>{u.name}</option>)}
                    </select>
                    <select
                      value={departmentId}
                      disabled={["UNIVERSITY_ADMIN", "ADMIN", "SUPPORT_AGENT"].includes(roleKey)}
                      onChange={(e) => setDepartmentId(e.target.value)}
                      className="h-9 rounded-md border border-[#d4e2da] bg-white px-2 text-xs disabled:bg-gray-100"
                    >
                      {!departmentScoped && roleKey !== "DEPARTMENT_ADMIN" ? <option value="">University-wide role</option> : <option value="">Select a department</option>}
                      {departments
                        .filter((department) => department.universityId === universityId)
                        .map((department) => (
                          <option key={department.id} value={department.id}>
                            {department.code} · {department.name}
                          </option>
                        ))}
                    </select>
                    <Button size="sm" onClick={() => void assignRole(user.id)}>Confirm</Button>
                  </div>
                ) : null}
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
