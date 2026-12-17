import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getAuthContext, hasPermission } from "@/lib/auth/context";
import { questionListQuerySchema } from "@/modules/questions/schemas/question-schemas";
import { getQuestionFormOptions, listQuestions } from "@/modules/questions/services/question-admin-service";
import { QuestionsClient } from "./questions-client";

export const metadata: Metadata = { title: "Question bank — Admin" };

export default async function AdminQuestionsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const auth = await getAuthContext();
  if (!auth) redirect(`/login?callbackUrl=${encodeURIComponent("/admin/questions")}`);
  if (!hasPermission(auth, "questions:read") && !hasPermission(auth, "exams:read")) redirect("/dashboard");

  const raw = await searchParams;
  const parsed = questionListQuerySchema.safeParse({
    page: typeof raw.page === "string" ? raw.page : undefined,
    limit: typeof raw.limit === "string" ? raw.limit : undefined,
    search: typeof raw.search === "string" ? raw.search : undefined,
    status: typeof raw.status === "string" ? raw.status : undefined,
    type: typeof raw.type === "string" && raw.type ? raw.type : undefined,
    difficulty: typeof raw.difficulty === "string" && raw.difficulty ? raw.difficulty : undefined,
    courseId: typeof raw.courseId === "string" && raw.courseId ? raw.courseId : undefined,
    topicId: typeof raw.topicId === "string" && raw.topicId ? raw.topicId : undefined,
    universityId: typeof raw.universityId === "string" && raw.universityId ? raw.universityId : undefined,
    departmentId: typeof raw.departmentId === "string" && raw.departmentId ? raw.departmentId : undefined,
  });
  const query = parsed.success ? parsed.data : questionListQuerySchema.parse({});

  const [{ items, total }, options] = await Promise.all([listQuestions(auth, query), getQuestionFormOptions(auth)]);

  return (
    <QuestionsClient
      items={items.map((question) => ({
        id: question.id,
        text: question.text,
        type: question.type,
        difficulty: question.difficulty,
        status: question.status,
        points: question.points,
        version: question.version,
        updatedAt: question.updatedAt.toISOString(),
        course: question.course,
        topic: question.topic,
        universityName: question.university.name,
        source: question.source,
        counts: question._count,
      }))}
      courses={options.courses.map((course) => ({
        id: course.id,
        code: course.code,
        title: course.title,
        universityId: course.universityId,
        departmentId: course.departmentId,
        universityName: course.university.name,
      }))}
      topics={options.topics.map((topic) => ({ id: topic.id, name: topic.name, courseId: topic.courseId, courseCode: topic.course.code }))}
      sources={options.sources}
      total={total}
      page={query.page}
      totalPages={Math.max(1, Math.ceil(total / query.limit))}
      filters={{ search: query.search ?? "", status: query.status, type: query.type ?? "", difficulty: query.difficulty ?? "", courseId: query.courseId ?? "" }}
      canWrite={hasPermission(auth, "questions:write")}
    />
  );
}
