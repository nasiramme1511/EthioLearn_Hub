import type { z } from "zod";
import {
  hasPermission,
  requireDepartmentScope,
  requirePermission,
  requireUniversityScope,
  type AuthContext,
} from "@/lib/auth/context";
import { errors } from "@/lib/validation/errors";
import {
  assertCollegeInUniversity,
  assertDepartmentInUniversity,
  assertNotDepartmentRestricted,
  assertTopicParentInCourse,
} from "../domain/academic-rules";
import * as repository from "../repositories/academic-admin-repository";
import {
  adminListQuerySchema,
  assignDepartmentRoleSchema,
  assignUniversityAdminSchema,
  createCollegeSchema,
  createCourseSchema,
  createDepartmentSchema,
  createProgramSchema,
  createTopicSchema,
  createUniversitySchema,
  updateCollegeSchema,
  updateCourseSchema,
  updateDepartmentSchema,
  updateProgramSchema,
  updateTopicSchema,
  updateUniversitySchema,
} from "../schemas/academic-schemas";

type ListQuery = z.infer<typeof adminListQuerySchema>;

function requireReadAcademic(context: AuthContext) {
  if (!hasPermission(context, "academic:read") && !hasPermission(context, "universities:read")) {
    throw errors.forbidden("Missing permission: academic:read");
  }
}

export async function getAdminOverview(context: AuthContext) {
  requireReadAcademic(context);
  return repository.getOverviewStats(context.universityScope, context.departmentScope);
}

// --- Universities ---

export async function listUniversities(context: AuthContext, query: ListQuery) {
  requireReadAcademic(context);
  return repository.listUniversities({
    universityScope: context.universityScope,
    search: query.search,
    status: query.status,
    page: query.page,
    limit: query.limit,
  });
}

export async function getUniversity(context: AuthContext, id: string) {
  requireReadAcademic(context);
  requireUniversityScope(context, id);
  const university = await repository.findUniversityById(id);
  if (!university) throw errors.notFound("University not found");
  return university;
}

export async function createUniversity(context: AuthContext, input: z.infer<typeof createUniversitySchema>) {
  requirePermission(context, "universities:write");
  if (!context.isGlobal) {
    throw errors.forbidden("Only central administrators can create universities");
  }
  return repository.createUniversity(context.userId, input);
}

export async function updateUniversity(
  context: AuthContext,
  id: string,
  input: z.infer<typeof updateUniversitySchema>,
) {
  requirePermission(context, "universities:write");
  requireUniversityScope(context, id);
  const existing = await repository.findUniversityById(id);
  if (!existing) throw errors.notFound("University not found");
  return repository.updateUniversity(context.userId, id, input);
}

export async function setUniversityStatus(context: AuthContext, id: string, isActive: boolean) {
  return updateUniversity(context, id, { isActive });
}

export async function assignUniversityAdmin(
  context: AuthContext,
  universityId: string,
  input: z.infer<typeof assignUniversityAdminSchema>,
) {
  requirePermission(context, "users:write");
  requireUniversityScope(context, universityId);
  assertNotDepartmentRestricted(context, "assign university administrators");
  const university = await repository.findUniversityById(universityId);
  if (!university) throw errors.notFound("University not found");
  return repository.assignUniversityRole(context.userId, universityId, input.email, "UNIVERSITY_ADMIN");
}

// --- Colleges ---

export async function listColleges(context: AuthContext, query: ListQuery) {
  requirePermission(context, "academic:read");
  if (query.universityId) requireUniversityScope(context, query.universityId);
  return repository.listColleges({
    universityScope: context.universityScope,
    departmentScope: context.departmentScope,
    universityId: query.universityId,
    search: query.search,
    status: query.status,
    page: query.page,
    limit: query.limit,
  });
}

export async function getCollege(context: AuthContext, id: string) {
  requirePermission(context, "academic:read");
  const college = await repository.findCollegeById(id);
  if (!college) throw errors.notFound("College not found");
  requireUniversityScope(context, college.universityId);
  if (context.departmentScope !== null) {
    const visibleDepartments = college.departments.filter((dept) => context.departmentScope!.includes(dept.id));
    if (visibleDepartments.length === 0) {
      throw errors.forbidden("This college is outside your administrative scope");
    }
    return { ...college, departments: visibleDepartments };
  }
  return college;
}

export async function createCollege(context: AuthContext, input: z.infer<typeof createCollegeSchema>) {
  requirePermission(context, "academic:write");
  assertNotDepartmentRestricted(context, "create colleges");
  requireUniversityScope(context, input.universityId);
  const university = await repository.findUniversityById(input.universityId);
  if (!university) throw errors.notFound("University not found");
  return repository.createCollege(context.userId, input);
}

export async function updateCollege(
  context: AuthContext,
  id: string,
  input: z.infer<typeof updateCollegeSchema>,
) {
  requirePermission(context, "academic:write");
  assertNotDepartmentRestricted(context, "modify colleges");
  const existing = await repository.findCollegeById(id);
  if (!existing) throw errors.notFound("College not found");
  requireUniversityScope(context, existing.universityId);
  return repository.updateCollege(context.userId, id, existing.universityId, input);
}

export async function setCollegeStatus(context: AuthContext, id: string, isActive: boolean) {
  return updateCollege(context, id, { isActive });
}

// --- Departments ---

export async function listDepartments(context: AuthContext, query: ListQuery) {
  requirePermission(context, "academic:read");
  if (query.universityId) requireUniversityScope(context, query.universityId);
  if (query.departmentId && context.departmentScope !== null && !context.departmentScope.includes(query.departmentId)) {
    throw errors.forbidden("This department is outside your administrative scope");
  }
  return repository.listDepartments({
    universityScope: context.universityScope,
    departmentScope: context.departmentScope,
    universityId: query.universityId,
    collegeId: query.collegeId,
    search: query.search,
    status: query.status,
    page: query.page,
    limit: query.limit,
  });
}

export async function getDepartment(context: AuthContext, id: string) {
  requirePermission(context, "academic:read");
  const department = await repository.findDepartmentById(id);
  if (!department) throw errors.notFound("Department not found");
  requireDepartmentScope(context, department.universityId, department.id);
  return department;
}

export async function createDepartment(context: AuthContext, input: z.infer<typeof createDepartmentSchema>) {
  requirePermission(context, "academic:write");
  assertNotDepartmentRestricted(context, "create departments");
  requireUniversityScope(context, input.universityId);
  const college = await repository.findCollegeById(input.collegeId);
  if (!college) throw errors.notFound("College not found");
  assertCollegeInUniversity(college.universityId, input.universityId);
  return repository.createDepartment(context.userId, input);
}

export async function updateDepartment(
  context: AuthContext,
  id: string,
  input: z.infer<typeof updateDepartmentSchema>,
) {
  requirePermission(context, "academic:write");
  const existing = await repository.findDepartmentById(id);
  if (!existing) throw errors.notFound("Department not found");
  requireDepartmentScope(context, existing.universityId, existing.id);

  if (input.collegeId && input.collegeId !== existing.collegeId) {
    assertNotDepartmentRestricted(context, "move departments across colleges");
    const college = await repository.findCollegeById(input.collegeId);
    if (!college) throw errors.notFound("Target college not found");
    assertCollegeInUniversity(college.universityId, existing.universityId);
  }
  return repository.updateDepartment(context.userId, id, existing.universityId, input);
}

export async function setDepartmentStatus(context: AuthContext, id: string, isActive: boolean) {
  requirePermission(context, "academic:publish");
  return updateDepartment(context, id, { isActive });
}

export async function assignDepartmentRole(
  context: AuthContext,
  departmentId: string,
  input: z.infer<typeof assignDepartmentRoleSchema>,
) {
  requirePermission(context, "users:write");
  const department = await repository.findDepartmentById(departmentId);
  if (!department) throw errors.notFound("Department not found");
  requireDepartmentScope(context, department.universityId, department.id);
  return repository.assignDepartmentRole(
    context.userId,
    department.universityId,
    department.id,
    input.email,
    input.roleKey,
  );
}

// --- Programs ---

export async function listPrograms(context: AuthContext, query: ListQuery) {
  requirePermission(context, "academic:read");
  if (query.universityId) requireUniversityScope(context, query.universityId);
  if (query.departmentId && context.departmentScope !== null && !context.departmentScope.includes(query.departmentId)) {
    throw errors.forbidden("This department is outside your administrative scope");
  }
  return repository.listPrograms({
    universityScope: context.universityScope,
    departmentScope: context.departmentScope,
    universityId: query.universityId,
    departmentId: query.departmentId,
    search: query.search,
    status: query.status,
    page: query.page,
    limit: query.limit,
  });
}

export async function getProgram(context: AuthContext, id: string) {
  requirePermission(context, "academic:read");
  const program = await repository.findProgramById(id);
  if (!program) throw errors.notFound("Program not found");
  requireDepartmentScope(context, program.universityId, program.departmentId);
  return program;
}

export async function createProgram(context: AuthContext, input: z.infer<typeof createProgramSchema>) {
  requirePermission(context, "academic:write");
  requireDepartmentScope(context, input.universityId, input.departmentId);
  const department = await repository.findDepartmentById(input.departmentId);
  if (!department) throw errors.notFound("Department not found");
  assertDepartmentInUniversity(department.universityId, input.universityId);
  return repository.createProgram(context.userId, input);
}

export async function updateProgram(
  context: AuthContext,
  id: string,
  input: z.infer<typeof updateProgramSchema>,
) {
  requirePermission(context, "academic:write");
  const existing = await repository.findProgramById(id);
  if (!existing) throw errors.notFound("Program not found");
  requireDepartmentScope(context, existing.universityId, existing.departmentId);

  if (input.departmentId && input.departmentId !== existing.departmentId) {
    requireDepartmentScope(context, existing.universityId, input.departmentId);
    const department = await repository.findDepartmentById(input.departmentId);
    if (!department) throw errors.notFound("Target department not found");
    assertDepartmentInUniversity(department.universityId, existing.universityId);
  }
  return repository.updateProgram(context.userId, id, existing.universityId, input);
}

export async function setProgramStatus(context: AuthContext, id: string, isActive: boolean) {
  requirePermission(context, "academic:publish");
  return updateProgram(context, id, { isActive });
}

// --- Courses ---

export async function listCourses(context: AuthContext, query: ListQuery) {
  requirePermission(context, "academic:read");
  if (query.universityId) requireUniversityScope(context, query.universityId);
  if (query.departmentId && context.departmentScope !== null && !context.departmentScope.includes(query.departmentId)) {
    throw errors.forbidden("This department is outside your administrative scope");
  }
  return repository.listCourses({
    universityScope: context.universityScope,
    departmentScope: context.departmentScope,
    universityId: query.universityId,
    departmentId: query.departmentId,
    programId: query.programId,
    category: query.category,
    search: query.search,
    status: query.status,
    page: query.page,
    limit: query.limit,
  });
}

export async function getCourse(context: AuthContext, id: string) {
  requirePermission(context, "academic:read");
  const course = await repository.findCourseById(id);
  if (!course) throw errors.notFound("Course not found");
  requireDepartmentScope(context, course.universityId, course.departmentId);
  return course;
}

async function validateCourseRelations(
  universityId: string,
  departmentId: string | null | undefined,
  programIds: string[] | undefined,
) {
  if (departmentId) {
    const department = await repository.findDepartmentById(departmentId);
    if (!department) throw errors.notFound("Department not found");
    assertDepartmentInUniversity(department.universityId, universityId);
  }
  if (programIds && programIds.length > 0) {
    const programs = await repository.findProgramsByIds(programIds);
    if (programs.length !== new Set(programIds).size) {
      throw errors.badRequest("One or more selected programs do not exist");
    }
    for (const program of programs) {
      if (program.universityId !== universityId) {
        throw errors.badRequest("Selected programs must belong to the same university");
      }
      if (departmentId && program.departmentId !== departmentId) {
        throw errors.badRequest("Selected programs must belong to the selected department");
      }
    }
  }
}

export async function createCourse(context: AuthContext, input: z.infer<typeof createCourseSchema>) {
  requirePermission(context, "academic:write");
  requireDepartmentScope(context, input.universityId, input.departmentId ?? null);
  await validateCourseRelations(input.universityId, input.departmentId, input.programIds);
  return repository.createCourse(context.userId, input);
}

export async function updateCourse(
  context: AuthContext,
  id: string,
  input: z.infer<typeof updateCourseSchema>,
) {
  requirePermission(context, "academic:write");
  const existing = await repository.findCourseById(id);
  if (!existing) throw errors.notFound("Course not found");
  requireDepartmentScope(context, existing.universityId, existing.departmentId);

  const nextDepartmentId = input.departmentId !== undefined ? input.departmentId : existing.departmentId;
  requireDepartmentScope(context, existing.universityId, nextDepartmentId);
  await validateCourseRelations(existing.universityId, nextDepartmentId, input.programIds);
  return repository.updateCourse(context.userId, id, existing.universityId, input);
}

export async function setCourseStatus(context: AuthContext, id: string, isActive: boolean) {
  requirePermission(context, "academic:publish");
  const existing = await repository.findCourseById(id);
  if (!existing) throw errors.notFound("Course not found");
  requireDepartmentScope(context, existing.universityId, existing.departmentId);
  return repository.updateCourse(context.userId, id, existing.universityId, { isActive });
}

// --- Topics ---

export async function listTopics(context: AuthContext, query: ListQuery) {
  requirePermission(context, "academic:read");
  if (query.universityId) requireUniversityScope(context, query.universityId);
  return repository.listTopics({
    universityScope: context.universityScope,
    departmentScope: context.departmentScope,
    universityId: query.universityId,
    courseId: query.courseId,
    search: query.search,
    status: query.status,
    page: query.page,
    limit: query.limit,
  });
}

export async function getTopic(context: AuthContext, id: string) {
  requirePermission(context, "academic:read");
  const topic = await repository.findTopicById(id);
  if (!topic) throw errors.notFound("Topic not found");
  requireDepartmentScope(context, topic.universityId, topic.course.departmentId);
  return topic;
}

export async function createTopic(context: AuthContext, input: z.infer<typeof createTopicSchema>) {
  requirePermission(context, "academic:write");
  const course = await repository.findCourseById(input.courseId);
  if (!course) throw errors.notFound("Course not found");
  requireDepartmentScope(context, course.universityId, course.departmentId);

  if (input.parentId) {
    const parent = await repository.findTopicById(input.parentId);
    if (!parent) throw errors.notFound("Parent topic not found");
    assertTopicParentInCourse(parent.courseId, course.id);
  }

  return repository.createTopic(context.userId, {
    ...input,
    universityId: course.universityId,
  });
}

export async function updateTopic(
  context: AuthContext,
  id: string,
  input: z.infer<typeof updateTopicSchema>,
) {
  requirePermission(context, "academic:write");
  const existing = await repository.findTopicById(id);
  if (!existing) throw errors.notFound("Topic not found");
  requireDepartmentScope(context, existing.universityId, existing.course.departmentId);

  if (input.parentId) {
    const parent = await repository.findTopicById(input.parentId);
    if (!parent) throw errors.notFound("Parent topic not found");
    assertTopicParentInCourse(parent.courseId, existing.courseId, existing.id, input.parentId);
  }

  return repository.updateTopic(context.userId, id, existing.universityId, input);
}

export async function setTopicStatus(context: AuthContext, id: string, isActive: boolean) {
  requirePermission(context, "academic:publish");
  const existing = await repository.findTopicById(id);
  if (!existing) throw errors.notFound("Topic not found");
  requireDepartmentScope(context, existing.universityId, existing.course.departmentId);
  return repository.updateTopic(context.userId, id, existing.universityId, { isActive });
}
