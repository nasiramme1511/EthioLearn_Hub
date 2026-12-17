import Link from "next/link";
import { notFound } from "next/navigation";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ExamCard } from "@/components/exam/exam-card";
import { AppError } from "@/lib/validation/errors";
import { getDepartmentPage } from "@/modules/academic/services/catalog-service";

export default async function DepartmentPage({ params }: { params: Promise<{ departmentId: string }> }) {
  const { departmentId } = await params;
  let data;
  try {
    data = await getDepartmentPage(departmentId);
  } catch (error) {
    if (error instanceof AppError && error.status === 404) notFound();
    throw error;
  }
  const { department, courses, exams } = data;

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
      <Link href="/categories/EXIT" className="text-sm font-medium text-brand-700 hover:underline">← All departments</Link>
      <div className="mt-3 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold text-ink-950">{department.name}</h1>
          <p className="mt-2 text-sm text-ink-600">{department.college.name} · {department.university.name}</p>
          {department.description ? <p className="mt-2 max-w-2xl text-sm text-ink-600">{department.description}</p> : null}
        </div>
        <div className="flex gap-6 text-sm text-ink-600">
          <span><strong className="text-ink-900">{department.examCount}</strong> exams</span>
          <span><strong className="text-ink-900">{department.courseCount}</strong> courses</span>
        </div>
      </div>

      <section className="mt-10">
        <h2 className="text-xl font-semibold text-ink-900">Courses in this department</h2>
        <div className="mt-4 grid gap-3 md:grid-cols-2 lg:grid-cols-3">
          {courses.length === 0 ? <p className="text-sm text-ink-600">No courses published yet.</p> : courses.map((course) => (
            <Link key={course.id} href={`/courses/${course.id}`}>
              <Card className="h-full transition-shadow hover:shadow-md">
                <CardHeader className="pb-2"><CardTitle className="text-base">{course.code} — {course.title}</CardTitle></CardHeader>
                <CardContent className="text-xs text-ink-600">{course.examCount} exams · {course.materialCount} resources</CardContent>
              </Card>
            </Link>
          ))}
        </div>
      </section>

      <section className="mt-10">
        <h2 className="text-xl font-semibold text-ink-900">Department examinations</h2>
        <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {exams.length === 0 ? <p className="text-sm text-ink-600">No published examinations for this department yet.</p> : exams.map((exam) => <ExamCard key={exam.id} exam={exam} />)}
        </div>
      </section>
    </div>
  );
}
