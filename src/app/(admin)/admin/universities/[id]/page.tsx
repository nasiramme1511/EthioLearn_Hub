import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { getAuthContext, hasPermission } from "@/lib/auth/context";
import { AppError } from "@/lib/validation/errors";
import { getUniversity } from "@/modules/administration";
import { UniversityDetailClient } from "./university-detail-client";

export const metadata: Metadata = { title: "University Detail — Admin" };

export default async function UniversityDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const auth = await getAuthContext();
  const { id } = await params;
  if (!auth) redirect(`/login?callbackUrl=${encodeURIComponent(`/admin/universities/${id}`)}`);

  let university;
  try {
    university = await getUniversity(auth, id);
  } catch (error) {
    if (error instanceof AppError && error.status === 404) notFound();
    throw error;
  }

  return (
    <div className="space-y-6">
      <header className="space-y-2">
        <Link href="/admin/universities" className="text-xs font-semibold text-brand-700 hover:underline">
          ← Back to universities
        </Link>
        <div className="flex flex-wrap items-center gap-2">
          <h1 className="text-2xl font-bold text-ink-950">{university.name}</h1>
          {university.shortName ? <Badge variant="brand">{university.shortName}</Badge> : null}
          <Badge variant={university.isActive ? "brand" : "amber"}>{university.isActive ? "Active" : "Inactive"}</Badge>
        </div>
        {university.description ? <p className="text-sm text-ink-600">{university.description}</p> : null}
      </header>

      <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card><CardContent className="p-4"><p className="text-xs text-ink-600">Colleges</p><p className="mt-1 text-xl font-bold">{university._count.colleges}</p></CardContent></Card>
        <Card><CardContent className="p-4"><p className="text-xs text-ink-600">Departments</p><p className="mt-1 text-xl font-bold">{university._count.departments}</p></CardContent></Card>
        <Card><CardContent className="p-4"><p className="text-xs text-ink-600">Programs</p><p className="mt-1 text-xl font-bold">{university._count.programs}</p></CardContent></Card>
        <Card><CardContent className="p-4"><p className="text-xs text-ink-600">Courses</p><p className="mt-1 text-xl font-bold">{university._count.courses}</p></CardContent></Card>
      </section>

      <UniversityDetailClient
        university={university}
        canEdit={hasPermission(auth, "universities:write")}
        canAssignAdmin={hasPermission(auth, "users:write") && auth.departmentScope === null}
      />

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader><CardTitle className="text-base">Colleges</CardTitle></CardHeader>
          <CardContent className="space-y-2">
            {university.colleges.length === 0 ? (
              <p className="text-sm text-ink-600">No colleges added yet.</p>
            ) : university.colleges.map((college) => (
              <Link
                key={college.id}
                href={`/admin/colleges/${college.id}`}
                className="flex items-center justify-between rounded-lg border border-[#e2ece6] p-3 text-sm hover:bg-[#f7faf8]"
              >
                <span className="font-medium text-ink-950">{college.code} — {college.name}</span>
                <span className="text-xs text-ink-600">{college._count.departments} depts</span>
              </Link>
            ))}
          </CardContent>
        </Card>

        <Card>
          <CardHeader><CardTitle className="text-base">Assigned university administrators</CardTitle></CardHeader>
          <CardContent className="space-y-2">
            {university.userRoles.length === 0 ? (
              <p className="text-sm text-ink-600">No university administrators assigned.</p>
            ) : university.userRoles.map((assignment) => (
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
