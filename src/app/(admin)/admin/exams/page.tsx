import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getAuthContext, hasPermission } from "@/lib/auth/context";
import { examListQuerySchema } from "@/modules/examinations/schemas/exam-admin-schemas";
import { listExamAcademicYears, listExams } from "@/modules/examinations/services/exam-admin-service";
import { getQuestionFormOptions } from "@/modules/questions/services/question-admin-service";
import { ExamsClient } from "./exams-client";

export const metadata: Metadata = { title: "Examinations — Admin" };

export default async function AdminExamsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const auth = await getAuthContext();
  if (!auth) redirect(`/login?callbackUrl=${encodeURIComponent("/admin/exams")}`);
  if (!hasPermission(auth, "exams:read") && !hasPermission(auth, "questions:read")) redirect("/dashboard");

  const raw = await searchParams;
  const parsed = examListQuerySchema.safeParse({
    page: typeof raw.page === "string" ? raw.page : undefined,
    limit: typeof raw.limit === "string" ? raw.limit : undefined,
    search: typeof raw.search === "string" ? raw.search : undefined,
    status: typeof raw.status === "string" ? raw.status : undefined,
    category: typeof raw.category === "string" && raw.category ? raw.category : undefined,
    universityId: typeof raw.universityId === "string" && raw.universityId ? raw.universityId : undefined,
    departmentId: typeof raw.departmentId === "string" && raw.departmentId ? raw.departmentId : undefined,
    courseId: typeof raw.courseId === "string" && raw.courseId ? raw.courseId : undefined,
  });
  const query = parsed.success ? parsed.data : examListQuerySchema.parse({});

  const [{ items, total }, options, years] = await Promise.all([
    listExams(auth, query),
    getQuestionFormOptions(auth),
    listExamAcademicYears(auth),
  ]);

  return (
    <ExamsClient
      items={items.map((exam) => ({
        id: exam.id,
        title: exam.title,
        status: exam.status,
        category: exam.category,
        durationMinutes: exam.durationMinutes,
        questionCount: exam.questionCount,
        totalMarks: exam.totalMarks,
        isPremium: exam.isPremium,
        accessPolicy: exam.accessPolicy,
        updatedAt: exam.updatedAt.toISOString(),
        universityName: exam.university.name,
        course: exam.course,
        department: exam.department ? { name: exam.department.name, college: exam.department.college?.name ?? null } : null,
      }))}
      courses={options.courses.map((course) => ({
        id: course.id,
        universityId: course.universityId,
        departmentId: course.departmentId,
        code: course.code,
        title: course.title,
        universityName: course.university.name,
      }))}
      years={years}
      total={total}
      page={query.page}
      totalPages={Math.max(1, Math.ceil(total / query.limit))}
      search={query.search ?? ""}
      status={query.status}
      courseId={query.courseId ?? ""}
      canWrite={hasPermission(auth, "exams:write")}
    />
  );
}
