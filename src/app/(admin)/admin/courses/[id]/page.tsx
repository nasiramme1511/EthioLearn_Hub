import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { getAuthContext } from "@/lib/auth/context";
import { AppError } from "@/lib/validation/errors";
import { getCourse } from "@/modules/administration";

export const metadata: Metadata = { title: "Course Detail — Admin" };

export default async function CourseDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const auth = await getAuthContext();
  const { id } = await params;
  if (!auth) redirect(`/login?callbackUrl=${encodeURIComponent(`/admin/courses/${id}`)}`);

  let course;
  try {
    course = await getCourse(auth, id);
  } catch (error) {
    if (error instanceof AppError && error.status === 404) notFound();
    throw error;
  }

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div className="space-y-2">
          <Link href="/admin/courses" className="text-xs font-semibold text-brand-700 hover:underline">
            ← Back to courses
          </Link>
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant="brand">{course.code}</Badge>
            <h1 className="text-2xl font-bold text-ink-950">{course.title}</h1>
            <Badge variant={course.isActive ? "brand" : "amber"}>{course.isActive ? "Active" : "Inactive"}</Badge>
          </div>
          <p className="text-sm text-ink-600">
            {course.university.name} {course.department ? `· ${course.department.name}` : ""} · {course.creditHours} credits
          </p>
          {course.description ? <p className="text-sm text-ink-700">{course.description}</p> : null}
        </div>
        <Link href={`/admin/topics?courseId=${course.id}`}>
          <Button>Manage topics</Button>
        </Link>
      </header>

      <Card>
        <CardHeader><CardTitle className="text-base">Course topics ({course.topics.length})</CardTitle></CardHeader>
        <CardContent className="space-y-2">
          {course.topics.length === 0 ? (
            <p className="text-sm text-ink-600">No topics defined for this course yet.</p>
          ) : course.topics.map((topic) => (
            <div key={topic.id} className="flex items-center justify-between rounded-lg border border-[#e2ece6] p-3 text-sm">
              <div>
                <p className="font-medium text-ink-950">#{topic.position} {topic.name}</p>
                {topic.description ? <p className="text-xs text-ink-600">{topic.description}</p> : null}
              </div>
              <div className="flex items-center gap-2">
                <span className="text-xs text-ink-600">{topic._count.questions} questions</span>
                <Badge variant={topic.isActive ? "brand" : "amber"}>{topic.isActive ? "Active" : "Inactive"}</Badge>
              </div>
            </div>
          ))}
        </CardContent>
      </Card>
    </div>
  );
}
