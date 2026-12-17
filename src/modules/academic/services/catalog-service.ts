import type { ExamCategoryKey } from "@/generated/prisma/client";
import { errors } from "@/lib/validation/errors";
import { getCategoryDefinition, isExamCategory } from "../domain/categories";
import * as repository from "../repositories/catalog-repository";
import type { ExamFilters } from "../repositories/catalog-repository";

export interface ExamQuery {
  category?: string;
  universityId?: string;
  collegeId?: string;
  departmentId?: string;
  programId?: string;
  courseId?: string;
  year?: string;
  accessPolicy?: string;
  availability?: string;
  search?: string;
  sort?: string;
  page?: string;
  limit?: string;
}

function normalizeQuery(query: ExamQuery) {
  const category = isExamCategory(query.category) ? query.category : undefined;
  const yearValue = query.year ? Number(query.year) : undefined;
  const pageValue = query.page ? Number(query.page) : undefined;
  const limitValue = query.limit ? Number(query.limit) : undefined;
  if (yearValue !== undefined && (!Number.isInteger(yearValue) || yearValue < 1900 || yearValue > 2200)) {
    throw errors.badRequest("Invalid year filter");
  }
  if (pageValue !== undefined && (!Number.isInteger(pageValue) || pageValue < 1)) {
    throw errors.badRequest("Invalid page");
  }
  if (limitValue !== undefined && (!Number.isInteger(limitValue) || limitValue < 1 || limitValue > 48)) {
    throw errors.badRequest("Invalid limit");
  }
  const sort: "newest" | "title" | "popular" | "duration" | "questions" =
    query.sort === "title" || query.sort === "popular" || query.sort === "duration" || query.sort === "questions"
      ? query.sort
      : "newest";
  const availability: "all" | "available" | "upcoming" | "closed" =
    query.availability === "available" || query.availability === "upcoming" || query.availability === "closed"
      ? query.availability
      : "all";
  const accessPolicy: ExamFilters["accessPolicy"] =
    query.accessPolicy === "PUBLIC" ||
    query.accessPolicy === "ENROLLED" ||
    query.accessPolicy === "SUBSCRIPTION" ||
    query.accessPolicy === "INVITE_ONLY"
      ? query.accessPolicy
      : undefined;
  return {
    category,
    universityId: query.universityId,
    collegeId: query.collegeId,
    departmentId: query.departmentId,
    programId: query.programId,
    courseId: query.courseId,
    year: yearValue,
    accessPolicy,
    availability,
    search: query.search?.trim() || undefined,
    sort,
    page: pageValue ?? 1,
    limit: limitValue ?? 12,
  };
}

export async function searchExams(query: ExamQuery = {}) {
  const filters = normalizeQuery(query);
  const { items, total } = await repository.listExams(filters);
  return {
    items,
    total,
    page: filters.page,
    limit: filters.limit,
    totalPages: Math.max(1, Math.ceil(total / filters.limit)),
    filters,
  };
}

export async function getExamDetail(examId: string) {
  return repository.requireExam(examId);
}

export async function getHomeData() {
  const [categories, options, featured] = await Promise.all([
    repository.getCategoryCounts(),
    getDiscoveryOptions(),
    repository.listExams({ sort: "popular", limit: 4 }),
  ]);
  return { categories, ...options, featured: featured.items };
}

export async function getStudentDashboardCategories() {
  return repository.getStudentCategoryCounts();
}

export async function getSubjectBrowserData(categoryKey: string) {
  if (!isExamCategory(categoryKey)) throw errors.notFound("Exam category not found");
  const category = getCategoryDefinition(categoryKey);
  const subjects = await repository.getCategorySubjects(categoryKey);
  return { category, ...subjects };
}

export async function getCategoryLanding(categoryKey: string) {
  if (!isExamCategory(categoryKey)) throw errors.notFound("Exam category not found");
  const category = getCategoryDefinition(categoryKey as ExamCategoryKey);
  const [departments, courses, exams, universities] = await Promise.all([
    repository.listDepartments({ category: categoryKey }),
    repository.listCourses({ category: categoryKey }),
    repository.listExams({ category: categoryKey, limit: 8, sort: "popular" }),
    repository.listUniversities(),
  ]);
  return { category, departments, courses, exams: exams.items, universities };
}

export async function getDepartmentPage(departmentId: string) {
  const department = await repository.findDepartment(departmentId);
  if (!department) throw errors.notFound("Department not found");
  const [courses, exams] = await Promise.all([
    repository.listCourses({ departmentId }),
    repository.listExams({ departmentId, limit: 24 }),
  ]);
  return { department, courses, exams: exams.items };
}

export async function getCoursePage(courseId: string) {
  const course = await repository.findCourse(courseId);
  if (!course) throw errors.notFound("Course not found");
  const exams = await repository.listExams({ courseId, limit: 24 });
  return { course, exams: exams.items };
}

export async function getDiscoveryOptions(filters: { universityId?: string; collegeId?: string; departmentId?: string } = {}) {
  const [universities, years, colleges, departments, programs, courses] = await Promise.all([
    repository.listUniversities(),
    repository.listAcademicYears(),
    repository.listColleges({ universityId: filters.universityId }),
    repository.listDepartments({ universityId: filters.universityId, collegeId: filters.collegeId }),
    repository.listPrograms({ universityId: filters.universityId, departmentId: filters.departmentId }),
    repository.listCourses({ universityId: filters.universityId, departmentId: filters.departmentId }),
  ]);
  return { universities, years, colleges, departments, programs, courses };
}
