import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { getAuthContext, hasPermission } from "@/lib/auth/context";
import { AppError } from "@/lib/validation/errors";
import { getQuestionFormOptions, getQuestion } from "@/modules/questions/services/question-admin-service";
import { QuestionDetailClient } from "./question-detail-client";

export const metadata: Metadata = { title: "Question — Admin" };

export default async function AdminQuestionDetailPage({ params }: { params: Promise<{ questionId: string }> }) {
  const auth = await getAuthContext();
  if (!auth) redirect(`/login?callbackUrl=${encodeURIComponent("/admin/questions")}`);
  if (!hasPermission(auth, "questions:read") && !hasPermission(auth, "exams:read")) redirect("/dashboard");

  const { questionId } = await params;
  let question;
  try {
    question = await getQuestion(auth, questionId);
  } catch (error) {
    if (error instanceof AppError && error.status === 404) notFound();
    throw error;
  }
  const options = await getQuestionFormOptions(auth);

  return (
    <QuestionDetailClient
      question={{
        id: question.id,
        text: question.text,
        type: question.type,
        difficulty: question.difficulty,
        status: question.status,
        points: question.points,
        version: question.version,
        academicYear: question.academicYear,
        correctText: question.correctText,
        correctBoolean: question.correctBoolean,
        publishedAt: question.publishedAt?.toISOString() ?? null,
        createdAt: question.createdAt.toISOString(),
        updatedAt: question.updatedAt.toISOString(),
        course: {
          id: question.course.id,
          code: question.course.code,
          title: question.course.title,
          departmentId: question.course.departmentId,
        },
        topic: question.topic,
        university: question.university,
        source: question.source,
        options: question.options.map((option) => ({
          id: option.id,
          text: option.text,
          position: option.position,
          isCorrect: option.isCorrect,
          explanation: option.explanation,
        })),
        explanations: question.explanations.map((item) => ({
          id: item.id,
          body: item.body,
          isApproved: item.isApproved,
          createdAt: item.createdAt.toISOString(),
          createdBy: item.createdBy,
        })),
        tags: question.tags.map((item) => item.tag.name),
        reviews: question.reviews.map((review) => ({
          id: review.id,
          decision: review.decision,
          comment: review.comment,
          reviewedAt: review.reviewedAt.toISOString(),
          reviewer: review.reviewer,
        })),
        exams: question.examQuestions.map((link) => ({
          id: link.exam.id,
          title: link.exam.title,
          status: link.exam.status,
          points: link.points,
        })),
      }}
      topics={options.topics
        .filter((topic) => topic.courseId === question.courseId)
        .map((topic) => ({ id: topic.id, name: topic.name }))}
      sources={options.sources.map((source) => ({
        id: source.id,
        name: source.name,
        kind: source.kind,
        isVerified: source.isVerified,
      }))}
      canWrite={hasPermission(auth, "questions:write")}
      canReview={hasPermission(auth, "questions:review")}
    />
  );
}
