import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowUpRight } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ExamCard } from "@/components/exam/exam-card";
import { getCategoryLanding } from "@/modules/academic/services/catalog-service";
import { AppError } from "@/lib/validation/errors";

export default async function CategoryPage({ params }: { params: Promise<{ category: string }> }) {
  const { category } = await params;
  let data;
  try {
    data = await getCategoryLanding(category);
  } catch (error) {
    if (error instanceof AppError && error.status === 404) notFound();
    throw error;
  }
  const { category: definition, departments, courses, exams } = data;

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
      <div className="mb-8">
        <Link href="/" className="text-sm font-medium text-brand-700 hover:underline">← Home</Link>
        <h1 className="mt-3 text-3xl font-bold text-ink-950">{definition.name}</h1>
        <p className="mt-2 max-w-3xl text-sm text-ink-600">{definition.description}</p>
        <p className="mt-1 text-xs text-ink-500">Primary audience: {definition.audience}</p>
      </div>

      <section className="mb-10">
        <h2 className="text-xl font-semibold text-ink-900">{category === "EXIT" ? "Departments" : "Subjects"}</h2>
        <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {departments.length === 0 ? (
            <Card className="sm:col-span-2 lg:col-span-3"><CardContent className="p-5 text-sm text-ink-600">No published departments in this category yet.</CardContent></Card>
          ) : departments.map((department) => (
            <Link key={department.id} href={`/departments/${department.id}`} className="group">
              <Card className="h-full transition-shadow hover:shadow-md">
                <CardHeader className="pb-2">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <CardTitle className="text-base">{department.name}</CardTitle>
                      <p className="mt-1 text-xs text-ink-500">{department.code} · {department.college.name}</p>
                    </div>
                    <ArrowUpRight className="h-4 w-4 text-brand-600 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
                  </div>
                </CardHeader>
                <CardContent className="text-xs text-ink-600">{department.examCount} exams · {department.courseCount} courses</CardContent>
              </Card>
            </Link>
          ))}
        </div>
      </section>

      <section className="mb-10">
        <h2 className="text-xl font-semibold text-ink-900">Courses</h2>
        <div className="mt-4 flex flex-wrap gap-2">
          {courses.length === 0 ? <p className="text-sm text-ink-600">No courses published yet.</p> : courses.map((course) => (
            <Link key={course.id} href={`/courses/${course.id}`} className="rounded-full border border-[#d5e2da] bg-white px-3 py-1.5 text-sm text-ink-700 hover:border-brand-300 hover:text-brand-700">
              {course.code} — {course.title} <span className="text-ink-500">({course.examCount})</span>
            </Link>
          ))}
        </div>
      </section>

      <section>
        <h2 className="text-xl font-semibold text-ink-900">Practice exams</h2>
        <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {exams.length === 0 ? <p className="text-sm text-ink-600">No published exams in this category yet.</p> : exams.map((exam) => <ExamCard key={exam.id} exam={exam} />)}
        </div>
      </section>
    </div>
  );
}
