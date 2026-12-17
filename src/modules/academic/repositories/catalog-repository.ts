import { Prisma, type ExamCategoryKey } from "@/generated/prisma/client";
import { prisma } from "@/lib/db/prisma";
import { errors } from "@/lib/validation/errors";
import { computeExamAvailability, type ExamAvailability } from "@/modules/examinations/domain/exam-rules";
import { EXAM_CATEGORIES } from "../domain/categories";

const examInclude = {
  university: { select: { id: true, name: true, shortName: true } },
  department: {
    select: {
      id: true,
      name: true,
      code: true,
      college: { select: { id: true, name: true, code: true } },
    },
  },
  course: { select: { id: true, code: true, title: true, isFreshman: true } },
  academicYear: { select: { id: true, year: true, label: true } },
  _count: { select: { attempts: true, questions: true } },
} as const satisfies Prisma.ExamInclude;

type ExamRecord = Prisma.ExamGetPayload<{ include: typeof examInclude }>;

export interface ExamSummary {
  id: string;
  title: string;
  description: string | null;
  instructions: string | null;
  category: ExamCategoryKey;
  university: { id: string; name: string; shortName: string | null };
  department: {
    id: string;
    name: string;
    code: string;
    college: { id: string; name: string; code: string } | null;
  } | null;
  course: { id: string; code: string; title: string; isFreshman: boolean };
  year: number | null;
  yearLabel: string | null;
  durationMinutes: number;
  questionCount: number;
  storedQuestionCount: number;
  totalMarks: number;
  isPremium: boolean;
  accessPolicy: string;
  passMarkPercent: number | null;
  maxAttempts: number | null;
  retakeCooldownHours: number | null;
  attemptCount: number;
  publishedAt: Date | null;
  startsAt: Date | null;
  endsAt: Date | null;
  availability: ExamAvailability;
  availableModes: string[];
  sourceLabel: string;
}

export interface ExamFilters {
  category?: ExamCategoryKey;
  universityId?: string;
  collegeId?: string;
  departmentId?: string;
  programId?: string;
  courseId?: string;
  year?: number;
  accessPolicy?: "PUBLIC" | "ENROLLED" | "SUBSCRIPTION" | "INVITE_ONLY";
  availability?: "all" | "available" | "upcoming" | "closed";
  search?: string;
  sort?: "newest" | "title" | "popular" | "duration" | "questions";
  page?: number;
  limit?: number;
}

function mapExam(exam: ExamRecord): ExamSummary {
  return {
    id: exam.id,
    title: exam.title,
    description: exam.description,
    instructions: exam.instructions,
    category: exam.category,
    university: exam.university,
    department: exam.department,
    course: exam.course,
    year: exam.academicYear?.year ?? null,
    yearLabel: exam.academicYear?.label ?? null,
    durationMinutes: exam.durationMinutes,
    questionCount: exam.questionCount,
    storedQuestionCount: exam._count.questions,
    totalMarks: exam.totalMarks,
    isPremium: exam.isPremium,
    accessPolicy: exam.accessPolicy,
    passMarkPercent: exam.passMarkPercent,
    maxAttempts: exam.maxAttempts,
    retakeCooldownHours: exam.retakeCooldownHours,
    attemptCount: exam._count.attempts,
    publishedAt: exam.publishedAt,
    startsAt: exam.startsAt,
    endsAt: exam.endsAt,
    availability: computeExamAvailability(exam),
    availableModes: ["PRACTICE", "TIMED"],
    sourceLabel: "Original/sample practice content unless explicitly labelled otherwise",
  };
}

function examWhere(filters: ExamFilters, now = new Date()): Prisma.ExamWhereInput {
  const where: Prisma.ExamWhereInput = { status: "PUBLISHED", deletedAt: null };
  if (filters.category) where.category = filters.category;
  if (filters.universityId) where.universityId = filters.universityId;
  if (filters.departmentId) where.departmentId = filters.departmentId;
  if (filters.collegeId) where.department = { collegeId: filters.collegeId };
  if (filters.programId) where.course = { programCourses: { some: { programId: filters.programId } } };
  if (filters.courseId) where.courseId = filters.courseId;
  if (filters.year) where.academicYear = { year: filters.year };
  if (filters.accessPolicy) where.accessPolicy = filters.accessPolicy;
  if (filters.availability === "available") {
    where.AND = [
      { OR: [{ startsAt: null }, { startsAt: { lte: now } }] },
      { OR: [{ endsAt: null }, { endsAt: { gt: now } }] },
    ];
  } else if (filters.availability === "upcoming") {
    where.startsAt = { gt: now };
  } else if (filters.availability === "closed") {
    where.endsAt = { lte: now };
  }
  if (filters.search) {
    const contains = { contains: filters.search, mode: "insensitive" as const };
    where.OR = [
      { title: contains },
      { description: contains },
      { course: { title: contains } },
      { course: { code: contains } },
      { university: { name: contains } },
      { department: { name: contains } },
    ];
  }
  return where;
}

function examOrderBy(sort: ExamFilters["sort"]): Prisma.ExamOrderByWithRelationInput[] {
  if (sort === "title") return [{ title: "asc" }, { publishedAt: "desc" }];
  if (sort === "popular") return [{ attempts: { _count: "desc" } }, { publishedAt: "desc" }];
  if (sort === "duration") return [{ durationMinutes: "asc" }, { title: "asc" }];
  if (sort === "questions") return [{ questionCount: "desc" }, { title: "asc" }];
  return [{ publishedAt: "desc" }, { title: "asc" }];
}

export async function listExams(filters: ExamFilters = {}) {
  const page = filters.page ?? 1;
  const limit = filters.limit ?? 12;
  const where = examWhere(filters);
  const [records, total] = await Promise.all([
    prisma.exam.findMany({
      where,
      include: examInclude,
      orderBy: examOrderBy(filters.sort),
      skip: (page - 1) * limit,
      take: limit,
    }),
    prisma.exam.count({ where }),
  ]);
  return { items: records.map(mapExam), total };
}

export async function findExam(examId: string) {
  const record = await prisma.exam.findFirst({
    where: { id: examId, status: "PUBLISHED", deletedAt: null },
    include: examInclude,
  });
  return record ? mapExam(record) : null;
}

export async function requireExam(examId: string) {
  const exam = await findExam(examId);
  if (!exam) throw errors.notFound("Examination not found");
  return exam;
}

export async function getCategoryCounts() {
  const [grouped, departments, courses] = await Promise.all([
    prisma.exam.groupBy({
      by: ["category"],
      where: { status: "PUBLISHED", deletedAt: null },
      _count: { _all: true },
    }),
    prisma.department.count({
      where: {
        deletedAt: null,
        exams: { some: { status: "PUBLISHED", deletedAt: null, category: "EXIT" } },
      },
    }),
    prisma.course.count({
      where: {
        deletedAt: null,
        exams: { some: { status: "PUBLISHED", deletedAt: null } },
      },
    }),
  ]);
  const examCounts = new Map(grouped.map((row) => [row.category, row._count._all]));
  return EXAM_CATEGORIES.map((category) => ({
    ...category,
    examCount: examCounts.get(category.key) ?? 0,
    subjectCount: category.key === "EXIT" ? departments : courses,
  }));
}

export interface StudentCategoryCount {
  key: ExamCategoryKey;
  name: string;
  shortName: string;
  description: string;
  icon: "graduation" | "door" | "book";
  href: string;
  examCount: number;
  subjectCount: number;
  subjectsWithExams: number;
}

/**
 * Real category counts for the authenticated student dashboard.
 * `subjectCount` is the total number of subjects/departments in the category,
 * while `subjectsWithExams` counts only those with at least one published exam.
 */
export async function getStudentCategoryCounts(): Promise<StudentCategoryCount[]> {
  const [
    examGroups,
    departmentTotal,
    departmentWithExams,
    freshmanTotal,
    freshmanWithExams,
    entranceTotal,
    entranceWithExams,
  ] = await Promise.all([
    prisma.exam.groupBy({
      by: ["category"],
      where: { status: "PUBLISHED", deletedAt: null },
      _count: { _all: true },
    }),
    prisma.department.count({ where: { deletedAt: null, isActive: true } }),
    prisma.department.count({
      where: {
        deletedAt: null,
        isActive: true,
        exams: { some: { status: "PUBLISHED", deletedAt: null, category: "EXIT" } },
      },
    }),
    prisma.course.count({ where: { deletedAt: null, isActive: true, category: "FRESHMAN" } }),
    prisma.course.count({
      where: {
        deletedAt: null,
        isActive: true,
        category: "FRESHMAN",
        exams: { some: { status: "PUBLISHED", deletedAt: null, category: "FRESHMAN" } },
      },
    }),
    prisma.course.count({ where: { deletedAt: null, isActive: true, category: "ENTRANCE" } }),
    prisma.course.count({
      where: {
        deletedAt: null,
        isActive: true,
        category: "ENTRANCE",
        exams: { some: { status: "PUBLISHED", deletedAt: null, category: "ENTRANCE" } },
      },
    }),
  ]);

  const examCounts = new Map(examGroups.map((row) => [row.category, row._count._all]));
  const subjectTotals: Record<ExamCategoryKey, { total: number; withExams: number }> = {
    EXIT: { total: departmentTotal, withExams: departmentWithExams },
    FRESHMAN: { total: freshmanTotal, withExams: freshmanWithExams },
    ENTRANCE: { total: entranceTotal, withExams: entranceWithExams },
  };

  return EXAM_CATEGORIES.map((category) => ({
    key: category.key,
    name: category.name,
    shortName: category.shortName,
    description: category.description,
    icon: category.icon,
    href: `/dashboard/browse/${category.key}`,
    examCount: examCounts.get(category.key) ?? 0,
    subjectCount: subjectTotals[category.key].total,
    subjectsWithExams: subjectTotals[category.key].withExams,
  }));
}

export interface BrowseSubject {
  id: string;
  name: string;
  code: string;
  kind: "department" | "course";
  context: string | null;
  examCount: number;
  years: number[];
  href: string;
}

export interface CategorySubjects {
  subjects: BrowseSubject[];
  totalSubjects: number;
  subjectsWithExams: number;
  totalExams: number;
}

export async function getCategorySubjects(category: ExamCategoryKey): Promise<CategorySubjects> {
  const totalExams = await prisma.exam.count({
    where: { status: "PUBLISHED", deletedAt: null, category },
  });

  if (category === "EXIT") {
    const departments = await prisma.department.findMany({
      where: { deletedAt: null, isActive: true },
      select: {
        id: true,
        name: true,
        code: true,
        college: { select: { name: true } },
        exams: {
          where: { status: "PUBLISHED", deletedAt: null, category: "EXIT" },
          select: { academicYear: { select: { year: true } } },
        },
      },
      orderBy: { name: "asc" },
    });
    const subjects = departments.map((department): BrowseSubject => ({
      id: department.id,
      name: department.name,
      code: department.code,
      kind: "department",
      context: department.college.name,
      examCount: department.exams.length,
      years: uniqueYears(department.exams),
      href: `/departments/${department.id}`,
    }));
    return {
      subjects,
      totalSubjects: subjects.length,
      subjectsWithExams: subjects.filter((subject) => subject.examCount > 0).length,
      totalExams,
    };
  }

  const courses = await prisma.course.findMany({
    where: { deletedAt: null, isActive: true, category },
    select: {
      id: true,
      code: true,
      title: true,
      description: true,
      exams: {
        where: { status: "PUBLISHED", deletedAt: null, category },
        select: { academicYear: { select: { year: true } } },
      },
    },
    orderBy: { title: "asc" },
  });
  const subjects = courses.map((course): BrowseSubject => ({
    id: course.id,
    name: course.title,
    code: course.code,
    kind: "course",
    context: course.description,
    examCount: course.exams.length,
    years: uniqueYears(course.exams),
    href: `/courses/${course.id}`,
  }));
  return {
    subjects,
    totalSubjects: subjects.length,
    subjectsWithExams: subjects.filter((subject) => subject.examCount > 0).length,
    totalExams,
  };
}

function uniqueYears(rows: ReadonlyArray<{ academicYear: { year: number } | null }>) {
  return Array.from(
    new Set(rows.map((row) => row.academicYear?.year).filter((year): year is number => typeof year === "number")),
  ).sort((a, b) => b - a);
}

export async function listUniversities() {
  return prisma.university.findMany({
    where: { isActive: true, deletedAt: null },
    select: { id: true, name: true, shortName: true, city: true, region: true },
    orderBy: { name: "asc" },
  });
}

export async function listAcademicYears() {
  return prisma.academicYear.findMany({
    where: { isActive: true },
    select: { id: true, year: true, label: true },
    orderBy: { year: "desc" },
  });
}

export async function listColleges(filters: { universityId?: string; search?: string } = {}) {
  return prisma.college.findMany({
    where: {
      deletedAt: null,
      isActive: true,
      ...(filters.universityId ? { universityId: filters.universityId } : {}),
      ...(filters.search
        ? {
            OR: [
              { name: { contains: filters.search, mode: "insensitive" as const } },
              { code: { contains: filters.search, mode: "insensitive" as const } },
            ],
          }
        : {}),
    },
    select: {
      id: true,
      name: true,
      code: true,
      university: { select: { id: true, name: true, shortName: true } },
    },
    orderBy: { name: "asc" },
  });
}

export async function listPrograms(filters: { universityId?: string; departmentId?: string; search?: string } = {}) {
  return prisma.program.findMany({
    where: {
      deletedAt: null,
      isActive: true,
      ...(filters.universityId ? { universityId: filters.universityId } : {}),
      ...(filters.departmentId ? { departmentId: filters.departmentId } : {}),
      ...(filters.search
        ? {
            OR: [
              { name: { contains: filters.search, mode: "insensitive" as const } },
              { code: { contains: filters.search, mode: "insensitive" as const } },
            ],
          }
        : {}),
    },
    select: {
      id: true,
      name: true,
      code: true,
      department: { select: { id: true, name: true, code: true } },
      university: { select: { id: true, name: true, shortName: true } },
    },
    orderBy: { name: "asc" },
  });
}

export interface DepartmentFilters {
  category?: ExamCategoryKey;
  universityId?: string;
  collegeId?: string;
  search?: string;
}

export async function listDepartments(filters: DepartmentFilters = {}) {
  const where: Prisma.DepartmentWhereInput = {
    deletedAt: null,
    ...(filters.universityId ? { universityId: filters.universityId } : {}),
    ...(filters.collegeId ? { collegeId: filters.collegeId } : {}),
    ...(filters.category ? { exams: { some: { status: "PUBLISHED", deletedAt: null, category: filters.category } } } : {}),
    ...(filters.search
      ? {
          OR: [
            { name: { contains: filters.search, mode: "insensitive" as const } },
            { code: { contains: filters.search, mode: "insensitive" as const } },
          ],
        }
      : {}),
  };
  const records = await prisma.department.findMany({
    where,
    select: {
      id: true,
      name: true,
      code: true,
      university: { select: { id: true, name: true, shortName: true } },
      college: { select: { id: true, name: true } },
      _count: {
        select: {
          exams: { where: { status: "PUBLISHED", deletedAt: null } },
          courses: { where: { deletedAt: null } },
        },
      },
    },
    orderBy: { name: "asc" },
  });
  return records.map((record) => ({
    id: record.id,
    name: record.name,
    code: record.code,
    university: record.university,
    college: record.college,
    examCount: record._count.exams,
    courseCount: record._count.courses,
  }));
}

export async function findDepartment(departmentId: string) {
  const record = await prisma.department.findFirst({
    where: { id: departmentId, deletedAt: null },
    select: {
      id: true,
      name: true,
      code: true,
      description: true,
      university: { select: { id: true, name: true, shortName: true } },
      college: { select: { id: true, name: true } },
      _count: {
        select: {
          exams: { where: { status: "PUBLISHED", deletedAt: null } },
          courses: { where: { deletedAt: null } },
        },
      },
    },
  });
  if (!record) return null;
  return {
    id: record.id,
    name: record.name,
    code: record.code,
    description: record.description,
    university: record.university,
    college: record.college,
    examCount: record._count.exams,
    courseCount: record._count.courses,
  };
}

export interface CourseFilters {
  category?: ExamCategoryKey;
  departmentId?: string;
  universityId?: string;
  search?: string;
}

export async function listCourses(filters: CourseFilters = {}) {
  const where: Prisma.CourseWhereInput = {
    deletedAt: null,
    ...(filters.departmentId ? { departmentId: filters.departmentId } : {}),
    ...(filters.universityId ? { universityId: filters.universityId } : {}),
    ...(filters.category ? { category: filters.category } : {}),
    ...(filters.search
      ? {
          OR: [
            { title: { contains: filters.search, mode: "insensitive" as const } },
            { code: { contains: filters.search, mode: "insensitive" as const } },
          ],
        }
      : {}),
  };
  const records = await prisma.course.findMany({
    where,
    select: {
      id: true,
      code: true,
      title: true,
      description: true,
      isFreshman: true,
      category: true,
      department: { select: { id: true, name: true, code: true } },
      university: { select: { id: true, name: true, shortName: true } },
      _count: {
        select: {
          exams: { where: { status: "PUBLISHED", deletedAt: null } },
          materials: { where: { status: "PUBLISHED", deletedAt: null } },
        },
      },
    },
    orderBy: [{ title: "asc" }],
  });
  return records.map((record) => ({
    id: record.id,
    code: record.code,
    title: record.title,
    description: record.description,
    isFreshman: record.isFreshman,
    category: record.category,
    department: record.department,
    university: record.university,
    examCount: record._count.exams,
    materialCount: record._count.materials,
  }));
}

export async function findCourse(courseId: string) {
  const record = await prisma.course.findFirst({
    where: { id: courseId, deletedAt: null },
    select: {
      id: true,
      code: true,
      title: true,
      description: true,
      isFreshman: true,
      category: true,
      department: { select: { id: true, name: true, code: true } },
      university: { select: { id: true, name: true, shortName: true } },
      _count: {
        select: {
          exams: { where: { status: "PUBLISHED", deletedAt: null } },
          materials: { where: { status: "PUBLISHED", deletedAt: null } },
        },
      },
    },
  });
  if (!record) return null;
  return {
    id: record.id,
    code: record.code,
    title: record.title,
    description: record.description,
    isFreshman: record.isFreshman,
    category: record.category,
    department: record.department,
    university: record.university,
    examCount: record._count.exams,
    materialCount: record._count.materials,
  };
}
