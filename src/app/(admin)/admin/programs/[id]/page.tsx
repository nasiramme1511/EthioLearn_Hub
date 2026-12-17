import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { getAuthContext } from "@/lib/auth/context";
import { AppError } from "@/lib/validation/errors";
import { getProgram } from "@/modules/administration";

export const metadata: Metadata = { title: "Program Detail — Admin" };

export default async function ProgramDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const auth = await getAuthContext();
  const { id } = await params;
  if (!auth) redirect(`/login?callbackUrl=${encodeURIComponent(`/admin/programs/${id}`)}`);

  let program;
  try {
    program = await getProgram(auth, id);
  } catch (error) {
    if (error instanceof AppError && error.status === 404) notFound();
    throw error;
  }

  return (
    <div className="space-y-6">
      <header className="space-y-2">
        <Link href="/admin/programs" className="text-xs font-semibold text-brand-700 hover:underline">
          ← Back to programs
        </Link>
        <div className="flex flex-wrap items-center gap-2">
          <Badge variant="brand">{program.code}</Badge>
          <h1 className="text-2xl font-bold text-ink-950">{program.name}</h1>
          <Badge variant={program.isActive ? "brand" : "amber"}>{program.isActive ? "Active" : "Inactive"}</Badge>
        </div>
        <p className="text-sm text-ink-600">
          {program.university.name} · {program.department.name} · {program.durationYears} years
        </p>
        {program.description ? <p className="text-sm text-ink-700">{program.description}</p> : null}
      </header>

      <Card>
        <CardHeader><CardTitle className="text-base">Assigned courses ({program.programCourses.length})</CardTitle></CardHeader>
        <CardContent className="space-y-2">
          {program.programCourses.length === 0 ? (
            <p className="text-sm text-ink-600">No courses linked to this program yet.</p>
          ) : program.programCourses.map(({ course }) => (
            <Link
              key={course.id}
              href={`/admin/courses/${course.id}`}
              className="flex items-center justify-between rounded-lg border border-[#e2ece6] p-3 text-sm hover:bg-[#f7faf8]"
            >
              <span className="font-medium text-ink-950">{course.code} — {course.title}</span>
              <Badge variant={course.isActive ? "brand" : "amber"}>{course.creditHours} cr</Badge>
            </Link>
          ))}
        </CardContent>
      </Card>
    </div>
  );
}
