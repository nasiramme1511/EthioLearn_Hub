import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { getAuthContext } from "@/lib/auth/context";
import { AppError } from "@/lib/validation/errors";
import { getCollege } from "@/modules/administration";

export const metadata: Metadata = { title: "College Detail — Admin" };

export default async function CollegeDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const auth = await getAuthContext();
  const { id } = await params;
  if (!auth) redirect(`/login?callbackUrl=${encodeURIComponent(`/admin/colleges/${id}`)}`);

  let college;
  try {
    college = await getCollege(auth, id);
  } catch (error) {
    if (error instanceof AppError && error.status === 404) notFound();
    throw error;
  }

  return (
    <div className="space-y-6">
      <header className="space-y-2">
        <Link href="/admin/colleges" className="text-xs font-semibold text-brand-700 hover:underline">
          ← Back to colleges
        </Link>
        <div className="flex flex-wrap items-center gap-2">
          <Badge variant="brand">{college.code}</Badge>
          <h1 className="text-2xl font-bold text-ink-950">{college.name}</h1>
          <Badge variant={college.isActive ? "brand" : "amber"}>{college.isActive ? "Active" : "Inactive"}</Badge>
        </div>
        <p className="text-sm text-ink-600">{college.university.name}</p>
        {college.description ? <p className="text-sm text-ink-700">{college.description}</p> : null}
      </header>

      <Card>
        <CardHeader><CardTitle className="text-base">Departments ({college.departments.length})</CardTitle></CardHeader>
        <CardContent className="space-y-2">
          {college.departments.length === 0 ? (
            <p className="text-sm text-ink-600">No departments in this college yet.</p>
          ) : college.departments.map((dept) => (
            <Link
              key={dept.id}
              href={`/admin/departments/${dept.id}`}
              className="flex items-center justify-between rounded-lg border border-[#e2ece6] p-3 text-sm hover:bg-[#f7faf8]"
            >
              <span className="font-medium text-ink-950">{dept.code} — {dept.name}</span>
              <span className="text-xs text-ink-600">{dept._count.programs} programs · {dept._count.courses} courses</span>
            </Link>
          ))}
        </CardContent>
      </Card>
    </div>
  );
}
