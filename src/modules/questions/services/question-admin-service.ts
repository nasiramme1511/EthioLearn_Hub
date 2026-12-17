import type { z } from "zod";
import type { QuestionStatus } from "@/generated/prisma/client";
import {
  hasPermission,
  requireDepartmentScope,
  requirePermission,
  requireUniversityScope,
  type AuthContext,
} from "@/lib/auth/context";
import { errors } from "@/lib/validation/errors";
import {
  assertQuestionContentEditable,
  assertQuestionPublishable,
  assertQuestionStatusTransition,
  questionFingerprint,
  validateQuestionAnswer,
} from "../domain/question-rules";
import * as repository from "../repositories/question-repository";
import {
  createQuestionSchema,
  questionActionSchema,
  questionListQuerySchema,
  questionReviewSchema,
  updateQuestionSchema,
} from "../schemas/question-schemas";

type ListQuery = z.infer<typeof questionListQuerySchema>;
type CreateInput = z.infer<typeof createQuestionSchema>;
type UpdateInput = z.infer<typeof updateQuestionSchema>;
type ActionInput = z.infer<typeof questionActionSchema>;
type ReviewInput = z.infer<typeof questionReviewSchema>;

const statusByAction: Record<Exclude<ActionInput["action"], "publish" | "unpublish" | "archive" | "restore">, QuestionStatus> = {
  submit: "PENDING_REVIEW",
};

function requireRead(context: AuthContext) {
  if (!hasPermission(context, "questions:read") && !hasPermission(context, "exams:read")) {
    throw errors.forbidden("Missing permission: questions:read");
  }
}

function assertQuestionScope(context: AuthContext, question: { universityId: string; course: { departmentId: string | null } }) {
  requireUniversityScope(context, question.universityId);
  requireDepartmentScope(context, question.universityId, question.course.departmentId);
}

async function requireCourse(context: AuthContext, courseId: string) {
  const course = await repository.findCourseForQuestion(courseId);
  if (!course) throw errors.notFound("Course not found");
  requireUniversityScope(context, course.universityId);
  requireDepartmentScope(context, course.universityId, course.departmentId);
  return course;
}

async function requireTopic(context: AuthContext, topicId: string, courseId: string) {
  const topic = await repository.findTopicForCourse(topicId);
  if (!topic || topic.deletedAt) throw errors.notFound("Topic not found");
  if (topic.courseId !== courseId) throw errors.badRequest("The topic does not belong to the selected course");
  requireUniversityScope(context, topic.universityId);
  return topic;
}

async function requireSource(context: AuthContext, sourceId: string) {
  const source = await repository.findSource(sourceId);
  if (!source) throw errors.notFound("Question source not found");
  if (source.universityId !== null) requireUniversityScope(context, source.universityId);
  return source;
}

export async function listQuestions(context: AuthContext, query: ListQuery) {
  requireRead(context);
  if (query.universityId) requireUniversityScope(context, query.universityId);
  if (query.departmentId && context.departmentScope !== null && !context.departmentScope.includes(query.departmentId)) {
    throw errors.forbidden("This department is outside your administrative scope");
  }
  return repository.listQuestions({
    ...query,
    universityScope: context.universityScope,
    departmentScope: context.departmentScope,
  });
}

export async function getQuestion(context: AuthContext, id: string) {
  requireRead(context);
  const question = await repository.findQuestionById(id);
  if (!question) throw errors.notFound("Question not found");
  assertQuestionScope(context, question);
  return question;
}

export async function createQuestion(context: AuthContext, input: CreateInput) {
  requirePermission(context, "questions:write");
  const course = await requireCourse(context, input.courseId);
  if (input.topicId) await requireTopic(context, input.topicId, input.courseId);
  if (input.sourceId) await requireSource(context, input.sourceId);

  const answer = validateQuestionAnswer({
    type: input.type,
    options: input.options,
    correctText: input.correctText,
    correctBoolean: input.correctBoolean,
  });

  return repository.createQuestion(context.userId, course.universityId, {
    courseId: input.courseId,
    topicId: input.topicId ?? null,
    type: input.type,
    difficulty: input.difficulty,
    text: input.text,
    fingerprint: questionFingerprint(course.universityId, course.code, input.text),
    correctText: answer.correctText,
    correctBoolean: answer.correctBoolean,
    points: input.points,
    timeEstimateSeconds: input.timeEstimateSeconds ?? null,
    academicYear: input.academicYear ?? null,
    sourceId: input.sourceId ?? null,
    options: answer.options,
    tags: input.tags,
    explanation: input.explanation ?? null,
  });
}

export async function updateQuestion(context: AuthContext, id: string, input: UpdateInput) {
  requirePermission(context, "questions:write");
  const existing = await repository.findQuestionById(id);
  if (!existing) throw errors.notFound("Question not found");
  assertQuestionScope(context, existing);

  const publishedExamCount = await repository.countPublishedExamUsage(id);
  assertQuestionContentEditable(existing.status, publishedExamCount);

  if (input.topicId) await requireTopic(context, input.topicId, existing.courseId);
  if (input.sourceId) await requireSource(context, input.sourceId);

  const type = input.type ?? existing.type;
  const options =
    input.options ??
    existing.options.map((option) => ({
      text: option.text,
      isCorrect: option.isCorrect,
      explanation: option.explanation,
    }));
  const answer = validateQuestionAnswer({
    type,
    options,
    correctText: input.correctText !== undefined ? input.correctText : existing.correctText,
    correctBoolean: input.correctBoolean !== undefined ? input.correctBoolean : existing.correctBoolean,
  });

  const text = input.text ?? existing.text;
  const fingerprint =
    input.text !== undefined
      ? questionFingerprint(existing.universityId, existing.course.code, text)
      : existing.fingerprint;

  return repository.updateQuestion(context.userId, existing, {
    topicId: input.topicId,
    type: input.type,
    difficulty: input.difficulty,
    text: input.text,
    fingerprint,
    correctText: answer.correctText,
    correctBoolean: answer.correctBoolean,
    points: input.points,
    timeEstimateSeconds: input.timeEstimateSeconds,
    academicYear: input.academicYear,
    sourceId: input.sourceId,
    options: answer.options,
    tags: input.tags,
    explanation: input.explanation,
    ...(existing.status === "PUBLISHED" ? { status: "DRAFT" as QuestionStatus } : {}),
    updatedById: context.userId,
  });
}

export async function changeQuestionStatus(context: AuthContext, id: string, input: ActionInput) {
  const question = await repository.findQuestionById(id);
  if (!question) throw errors.notFound("Question not found");
  assertQuestionScope(context, question);

  if (input.action === "publish" || input.action === "unpublish") {
    requirePermission(context, "questions:review");
  } else {
    requirePermission(context, "questions:write");
  }

  if (input.action === "publish") {
    assertQuestionStatusTransition(question.status, "PUBLISHED");
    assertQuestionPublishable({
      status: question.status,
      type: question.type,
      options: question.options,
      correctText: question.correctText,
      correctBoolean: question.correctBoolean,
    });
    return repository.setQuestionStatus(context.userId, id, "PUBLISHED");
  }

  if (input.action === "unpublish") {
    assertQuestionStatusTransition(question.status, "DRAFT");
    const publishedExamCount = await repository.countPublishedExamUsage(id);
    if (publishedExamCount > 0) {
      throw errors.conflict("This question belongs to a published examination. Unpublish the examination first.");
    }
    return repository.setQuestionStatus(context.userId, id, "DRAFT");
  }

  if (input.action === "archive") {
    assertQuestionStatusTransition(question.status, "ARCHIVED");
    return repository.setQuestionStatus(context.userId, id, "ARCHIVED");
  }

  if (input.action === "restore") {
    assertQuestionStatusTransition(question.status, "DRAFT");
    return repository.setQuestionStatus(context.userId, id, "DRAFT");
  }

  const target = statusByAction.submit;
  assertQuestionStatusTransition(question.status, target);
  return repository.setQuestionStatus(context.userId, id, target);
}

export async function reviewQuestion(context: AuthContext, id: string, input: ReviewInput) {
  requirePermission(context, "questions:review");
  const question = await repository.findQuestionById(id);
  if (!question) throw errors.notFound("Question not found");
  assertQuestionScope(context, question);
  if (question.status !== "PENDING_REVIEW") {
    throw errors.conflict("Only questions submitted for review can be reviewed");
  }
  if (input.decision === "REQUEST_CHANGES" && !input.comment) {
    throw errors.badRequest("Explain which changes are required");
  }
  if (input.decision === "APPROVE") {
    validateQuestionAnswer({
      type: question.type,
      options: question.options,
      correctText: question.correctText,
      correctBoolean: question.correctBoolean,
    });
  }
  const nextStatus: QuestionStatus =
    input.decision === "APPROVE" ? "APPROVED" : input.decision === "REJECT" ? "REJECTED" : "DRAFT";
  return repository.createQuestionReview(context.userId, id, input.decision, input.comment ?? null, nextStatus);
}

export async function getQuestionFormOptions(context: AuthContext) {
  requireRead(context);
  const [courses, topics, sources] = await Promise.all([
    repository.listAdminCourses({
      universityScope: context.universityScope,
      departmentScope: context.departmentScope,
    }),
    repository.listAdminTopics({
      universityScope: context.universityScope,
      departmentScope: context.departmentScope,
    }),
    repository.listQuestionSources(context.universityScope),
  ]);
  return { courses, topics, sources };
}

export { questionActionSchema, questionReviewSchema, questionListQuerySchema };
