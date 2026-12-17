import type { z } from "zod";
import { errors } from "@/lib/validation/errors";
import { assertNoAnswers, toStudentQuestionPreview, type StudentQuestionPreview } from "../domain/projection";
import * as repository from "../repositories/question-repository";
import { studentQuestionQuerySchema } from "../schemas/question-schemas";

type StudentQuery = z.infer<typeof studentQuestionQuerySchema>;

function project(item: NonNullable<Awaited<ReturnType<typeof repository.findStudentQuestion>>>): StudentQuestionPreview {
  return toStudentQuestionPreview({
    id: item.id,
    text: item.text,
    type: item.type,
    difficulty: item.difficulty,
    points: item.points,
    course: item.course,
    topic: item.topic,
    university: item.university,
    options: item.options,
    exams: item.examQuestions.map((link) => link.exam),
  });
}

export async function searchQuestionBank(query: StudentQuery) {
  const { items, total } = await repository.listStudentQuestions(query);
  const projected = items.map((item) => project(item));
  assertNoAnswers(projected);
  return {
    items: projected,
    total,
    page: query.page,
    limit: query.limit,
    totalPages: Math.max(1, Math.ceil(total / query.limit)),
    filters: query,
  };
}

export async function getQuestionBankDetail(questionId: string) {
  const question = await repository.findStudentQuestion(questionId);
  if (!question) throw errors.notFound("Question not found");
  const projected = project(question);
  assertNoAnswers(projected);
  return projected;
}

export async function getQuestionBankFilters(filters: {
  universityId?: string;
  departmentId?: string;
  programId?: string;
  courseId?: string;
  search?: string;
}) {
  const [universities, departments, programs, courses, topics] = await Promise.all([
    repository.listStudentUniversities(),
    repository.listStudentDepartments(filters.universityId),
    repository.listStudentPrograms(filters.universityId, filters.departmentId),
    repository.listStudentCourses(filters),
    repository.listStudentTopics({
      courseId: filters.courseId,
      universityId: filters.universityId,
      departmentId: filters.departmentId,
      search: filters.search,
    }),
  ]);
  return { universities, departments, programs, courses, topics };
}

export { studentQuestionQuerySchema };
