import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { getAuthContext, hasPermission } from "@/lib/auth/context";
import { AppError } from "@/lib/validation/errors";
import { getExam, listExamQuestionOptions } from "@/modules/examinations/services/exam-admin-service";
import { ExamDetailClient } from "./exam-detail-client";

export const metadata: Metadata = { title: "Examination — Admin" };

export default async function AdminExamDetailPage({ params }: { params: Promise<{ examId: string }> }) {
  const auth = await getAuthContext();
  if (!auth) redirect(`/login?callbackUrl=${encodeURIComponent("/admin/exams")}`);
  if (!hasPermission(auth, "exams:read") && !hasPermission(auth, "questions:read")) redirect("/dashboard");

  const { examId } = await params;
  let exam;
  try {
    exam = await getExam(auth, examId);
  } catch (error) {
    if (error instanceof AppError && error.status === 404) notFound();
    throw error;
  }

  const available = await listExamQuestionOptions(auth, {
    universityId: exam.universityId,
    courseId: exam.courseId,
  });
  const usedIds = new Set(exam.questions.map((link) => link.questionId));

  return (
    <ExamDetailClient
      exam={{
        id: exam.id,
        title: exam.title,
        description: exam.description,
        instructions: exam.instructions,
        status: exam.status,
        category: exam.category,
        durationMinutes: exam.durationMinutes,
        passMarkPercent: exam.passMarkPercent,
        maxAttempts: exam.maxAttempts,
        retakeCooldownHours: exam.retakeCooldownHours,
        accessPolicy: exam.accessPolicy,
        isPremium: exam.isPremium,
        questionCount: exam.questionCount,
        totalMarks: exam.totalMarks,
        startsAt: exam.startsAt?.toISOString() ?? null,
        endsAt: exam.endsAt?.toISOString() ?? null,
        publishedAt: exam.publishedAt?.toISOString() ?? null,
        university: exam.university,
        department: exam.department
          ? { id: exam.department.id, name: exam.department.name, code: exam.department.code, college: exam.department.college }
          : null,
        course: { id: exam.course.id, code: exam.course.code, title: exam.course.title },
        createdBy: exam.createdBy,
      }}
      questions={exam.questions.map((link) => ({
        id: link.id,
        position: link.position,
        points: link.points,
        question: {
          id: link.question.id,
          text: link.question.text,
          type: link.question.type,
          difficulty: link.question.difficulty,
          status: link.question.status,
          topic: link.question.topic,
          options: link.question.options,
        },
      }))}
      availableQuestions={available.filter((question) => !usedIds.has(question.id))}
      canWrite={hasPermission(auth, "exams:write")}
    />
  );
}
