import Link from "next/link";
import { notFound } from "next/navigation";
import { Card, CardContent } from "@/components/ui/card";
import { ExamCard } from "@/components/exam/exam-card";
import { AppError } from "@/lib/validation/errors";
import { getCoursePage } from "@/modules/academic/services/catalog-service";

export default async function CoursePage({ params }: { params: Promise<{ courseId: string }> }) {
  const { courseId } = await params;
  let data;
  try {
    data = await getCoursePage(courseId);
  } catch (error) {
    if (error instanceof AppError && error.status === 404) notFound();
    throw error;
  }
  const { course, exams } = data;

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
      <div className="flex flex-wrap items-center gap-2 text-sm text-brand-700">
        <Link href={course.category === "EXIT" ? "/categories/EXIT" : `/categories/${course.category}`} className="hover:underline">← {course.category === "EXIT" ? "Exit exams" : course.category === "FRESHMAN" ? "Freshman courses" : "Entrance exams"}</Link>
        {course.department ? <><span className="text-ink-500">/</span><Link href={`/departments/${course.department.id}`} className="hover:underline">{course.department.name}</Link></> : null}
      </div>
      <div className="mt-3 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold text-ink-950">{course.code} — {course.title}</h1>
          <p className="mt-2 text-sm text-ink-600">{course.university.name}{course.isFreshman ? " · Freshman course" : ""}</p>
          {course.description ? <p className="mt-2 max-w-2xl text-sm text-ink-600">{course.description}</p> : null}
        </div>
        <div className="flex gap-6 text-sm text-ink-600">
          <span><strong className="text-ink-900">{course.examCount}</strong> exams</span>
          <Link href="/materials" className="text-brand-700 hover:underline"><strong>{course.materialCount}</strong> resources</Link>
        </div>
      </div>

      <section className="mt-10">
        <h2 className="text-xl font-semibold text-ink-900">Practice examinations</h2>
        <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {exams.length === 0 ? (
            <Card className="sm:col-span-3"><CardContent className="p-6 text-sm text-ink-600">No published examinations for this course yet.</CardContent></Card>
          ) : exams.map((exam) => <ExamCard key={exam.id} exam={exam} />)}
        </div>
      </section>
    </div>
  );
}
