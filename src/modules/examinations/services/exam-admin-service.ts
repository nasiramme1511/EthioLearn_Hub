import type { z } from "zod";
import type { ExamStatus } from "@/generated/prisma/client";
import {
  hasPermission,
  requireDepartmentScope,
  requirePermission,
  requireUniversityScope,
  type AuthContext,
} from "@/lib/auth/context";
import { errors } from "@/lib/validation/errors";
import {
  assertExamMetadataEditable,
  assertExamPublishable,
  assertExamStatusTransition,
  assertExamStructurallyEditable,
} from "../domain/exam-rules";
import * as repository from "../repositories/exam-admin-repository";
import {
  createExamSchema,
  examListQuerySchema,
  examQuestionAddSchema,
  examQuestionReorderSchema,
  examQuestionUpdateSchema,
  examStatusActionSchema,
  updateExamSchema,
} from "../schemas/exam-admin-schemas";

type ListQuery = z.infer<typeof examListQuerySchema>;
type CreateInput = z.infer<typeof createExamSchema>;
type UpdateInput = z.infer<typeof updateExamSchema>;
type StatusInput = z.infer<typeof examStatusActionSchema>;
type AddQuestionInput = z.infer<typeof examQuestionAddSchema>;
type UpdateQuestionInput = z.infer<typeof examQuestionUpdateSchema>;
type ReorderInput = z.infer<typeof examQuestionReorderSchema>;

function requireRead(context: AuthContext) {
  if (!hasPermission(context, "exams:read") && !hasPermission(context, "questions:read")) {
    throw errors.forbidden("Missing permission: exams:read");
  }
}

function assertExamScope(context: AuthContext, exam: { universityId: string; departmentId: string | null }) {
  requireUniversityScope(context, exam.universityId);
  requireDepartmentScope(context, exam.universityId, exam.departmentId);
}

async function requireExam(context: AuthContext, examId: string) {
  const exam = await repository.findExamById(examId);
  if (!exam) throw errors.notFound("Examination not found");
  assertExamScope(context, exam);
  return exam;
}

async function validateCourseAssociation(context: AuthContext, universityId: string, courseId: string) {
  const course = await repository.findCourseForExam(courseId);
  if (!course || !course.isActive) throw errors.notFound("Course not found");
  if (course.universityId !== universityId) {
    throw errors.badRequest("The selected course belongs to a different university");
  }
  requireUniversityScope(context, course.universityId);
  requireDepartmentScope(context, course.universityId, course.departmentId);
  return course;
}

function assertDepartmentMatchesCourse(departmentId: string | null | undefined, courseDepartmentId: string | null) {
  if (departmentId !== undefined && departmentId !== null && departmentId !== courseDepartmentId) {
    throw errors.badRequest("The selected department does not match the course department");
  }
}

export async function listExams(context: AuthContext, query: ListQuery) {
  requireRead(context);
  if (query.universityId) requireUniversityScope(context, query.universityId);
  if (query.departmentId && context.departmentScope !== null && !context.departmentScope.includes(query.departmentId)) {
    throw errors.forbidden("This department is outside your administrative scope");
  }
  return repository.listExams({
    ...query,
    universityScope: context.universityScope,
    departmentScope: context.departmentScope,
  });
}

export async function getExam(context: AuthContext, examId: string) {
  requireRead(context);
  return requireExam(context, examId);
}

export async function createExam(context: AuthContext, input: CreateInput) {
  requirePermission(context, "exams:write");
  requireUniversityScope(context, input.universityId);
  const course = await validateCourseAssociation(context, input.universityId, input.courseId);
  assertDepartmentMatchesCourse(input.departmentId, course.departmentId);
  if (input.departmentId) {
    requireDepartmentScope(context, input.universityId, input.departmentId);
  }
  if (input.academicYearId) {
    const year = await repository.findAcademicYearForUniversity(input.academicYearId, input.universityId);
    if (!year) throw errors.badRequest("The selected academic year does not belong to this university");
  }
  return repository.createExam(context.userId, {
    ...input,
    universityId: input.universityId,
    courseId: input.courseId,
    title: input.title,
    departmentId: input.departmentId ?? course.departmentId,
    category: input.category ?? course.category,
  });
}

export async function updateExam(context: AuthContext, examId: string, input: UpdateInput) {
  requirePermission(context, "exams:write");
  const existing = await requireExam(context, examId);
  assertExamMetadataEditable(existing.status);

  let departmentId = input.departmentId;
  if (input.courseId) {
    const course = await validateCourseAssociation(context, existing.universityId, input.courseId);
    assertDepartmentMatchesCourse(input.departmentId, course.departmentId);
    if (input.departmentId === undefined) departmentId = course.departmentId;
  }
  if (departmentId) requireDepartmentScope(context, existing.universityId, departmentId);
  if (input.academicYearId) {
    const year = await repository.findAcademicYearForUniversity(input.academicYearId, existing.universityId);
    if (!year) throw errors.badRequest("The selected academic year does not belong to this university");
  }

  return repository.updateExam(context.userId, existing, {
    ...input,
    ...(departmentId !== undefined ? { departmentId } : {}),
  });
}

const actionTargets: Record<StatusInput["action"], ExamStatus> = {
  submit: "PENDING_REVIEW",
  publish: "PUBLISHED",
  unpublish: "DRAFT",
  archive: "ARCHIVED",
  restore: "DRAFT",
};

export async function changeExamStatus(context: AuthContext, examId: string, input: StatusInput) {
  requirePermission(context, "exams:write");
  const exam = await requireExam(context, examId);
  const target = actionTargets[input.action];
  assertExamStatusTransition(exam.status, target);

  if (input.action === "submit" && exam.status !== "DRAFT") {
    throw errors.conflict("Only draft examinations can be submitted for review");
  }
  if (input.action === "restore" && exam.status !== "ARCHIVED") {
    throw errors.conflict("Only archived examinations can be restored");
  }
  if (input.action === "publish") {
    assertExamPublishable(
      {
        durationMinutes: exam.durationMinutes,
        totalMarks: exam.totalMarks,
        passMarkPercent: exam.passMarkPercent,
        startsAt: exam.startsAt,
        endsAt: exam.endsAt,
      },
      exam.questions.map((link) => ({ status: link.question.status, deletedAt: link.question.deletedAt })),
    );
  }

  return repository.setExamStatus(context.userId, examId, target);
}

export async function addExamQuestion(context: AuthContext, examId: string, input: AddQuestionInput) {
  requirePermission(context, "exams:write");
  const exam = await requireExam(context, examId);
  assertExamStructurallyEditable(exam.status);

  const question = await repository.findQuestionForAssociation(input.questionId);
  if (!question) throw errors.notFound("Question not found");
  if (question.universityId !== exam.universityId || question.courseId !== exam.courseId) {
    throw errors.badRequest("Only questions from the examination course and university can be added");
  }
  if (question.status !== "PUBLISHED") {
    throw errors.badRequest("Only published questions can be added to an examination");
  }

  return repository.addExamQuestion(context.userId, examId, {
    questionId: input.questionId,
    points: input.points ?? question.points,
    position: input.position,
  });
}

export async function updateExamQuestion(
  context: AuthContext,
  examId: string,
  examQuestionId: string,
  input: UpdateQuestionInput,
) {
  requirePermission(context, "exams:write");
  const exam = await requireExam(context, examId);
  assertExamStructurallyEditable(exam.status);
  return repository.updateExamQuestion(context.userId, examId, examQuestionId, input);
}

export async function removeExamQuestion(context: AuthContext, examId: string, examQuestionId: string) {
  requirePermission(context, "exams:write");
  const exam = await requireExam(context, examId);
  assertExamStructurallyEditable(exam.status);
  return repository.removeExamQuestion(context.userId, examId, examQuestionId);
}

export async function reorderExamQuestions(context: AuthContext, examId: string, input: ReorderInput) {
  requirePermission(context, "exams:write");
  const exam = await requireExam(context, examId);
  assertExamStructurallyEditable(exam.status);
  return repository.reorderExamQuestions(context.userId, examId, input.items);
}

export async function listExamQuestionOptions(
  context: AuthContext,
  filters: { universityId?: string; courseId?: string; search?: string },
) {
  requireRead(context);
  if (filters.universityId) requireUniversityScope(context, filters.universityId);
  return repository.listPublishedQuestionsForSelection({
    universityScope: context.universityScope,
    departmentScope: context.departmentScope,
    universityId: filters.universityId,
    courseId: filters.courseId,
    search: filters.search,
  });
}

export async function listExamAcademicYears(context: AuthContext, universityId?: string) {
  requireRead(context);
  if (universityId) requireUniversityScope(context, universityId);
  return repository.listAcademicYears(context.universityScope);
}
