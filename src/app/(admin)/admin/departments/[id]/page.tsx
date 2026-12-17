import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { getAuthContext, hasPermission } from "@/lib/auth/context";
import { AppError } from "@/lib/validation/errors";
import { getDepartment } from "@/modules/administration";
import { DepartmentDetailClient } from "./department-detail-client";

export const metadata: Metadata = { title: "Department Detail — Admin" };

export default async function DepartmentDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const auth = await getAuthContext();
  const { id } = await params;
  if (!auth) redirect(`/login?callbackUrl=${encodeURIComponent(`/admin/departments/${id}`)}`);

  let department;
  try {
    department = await getDepartment(auth, id);
  } catch (error) {
    if (error instanceof AppError && error.status === 404) notFound();
    throw error;
  }

  return (
    <div className="space-y-6">
      <header className="space-y-2">
        <Link href="/admin/departments" className="text-xs font-semibold text-brand-700 hover:underline">
          ← Back to departments
        </Link>
        <div className="flex flex-wrap items-center gap-2">
          <Badge variant="brand">{department.code}</Badge>
          <h1 className="text-2xl font-bold text-ink-950">{department.name}</h1>
          <Badge variant={department.isActive ? "brand" : "amber"}>{department.isActive ? "Active" : "Inactive"}</Badge>
        </div>
        <p className="text-sm text-ink-600">
          {department.university.name} · {department.college.name}
        </p>
        {department.description ? <p className="text-sm text-ink-700">{department.description}</p> : null}
      </header>

      <DepartmentDetailClient
        department={department}
        canEdit={hasPermission(auth, "academic:write")}
        canAssignRoles={hasPermission(auth, "users:write")}
      />

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader><CardTitle className="text-base">Programs ({department.programs.length})</CardTitle></CardHeader>
          <CardContent className="space-y-2">
            {department.programs.length === 0 ? (
              <p className="text-sm text-ink-600">No programs in this department yet.</p>
            ) : department.programs.map((prog) => (
              <Link key={prog.id} href={`/admin/programs/${prog.id}`} className="flex items-center justify-between rounded-lg border border-[#e2ece6] p-3 text-sm hover:bg-[#f7faf8]">
                <span className="font-medium text-ink-950">{prog.code} — {prog.name}</span>
                <span className="text-xs text-ink-600">{prog._count.programCourses} courses</span>
              </Link>
            ))}
          </CardContent>
        </Card>

        <Card>
          <CardHeader><CardTitle className="text-base">Assigned department staff</CardTitle></CardHeader>
          <CardContent className="space-y-2">
            {department.userRoles.length === 0 ? (
              <p className="text-sm text-ink-600">No department-scoped staff assigned.</p>
            ) : department.userRoles.map((assignment) => (
              <div key={assignment.id} className="flex items-center justify-between rounded-lg border border-[#e2ece6] p-3 text-sm">
                <div>
                  <p className="font-medium text-ink-950">{assignment.user.name ?? assignment.user.email}</p>
                  <p className="text-xs text-ink-600">{assignment.user.email}</p>
                </div>
                <Badge variant="brand">{assignment.role.key}</Badge>
              </div>
            ))}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
