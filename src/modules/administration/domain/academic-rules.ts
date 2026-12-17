import type { AuthContext } from "@/lib/auth/context";
import { errors } from "@/lib/validation/errors";

export function assertHierarchyMatch(
  actualUniversityId: string,
  expectedUniversityId: string,
  entityLabel: string,
) {
  if (actualUniversityId !== expectedUniversityId) {
    throw errors.badRequest(`${entityLabel} does not belong to the selected university`);
  }
}

export function assertCollegeInUniversity(collegeUniversityId: string, universityId: string) {
  assertHierarchyMatch(collegeUniversityId, universityId, "College");
}

export function assertDepartmentInUniversity(departmentUniversityId: string, universityId: string) {
  assertHierarchyMatch(departmentUniversityId, universityId, "Department");
}

export function assertTopicParentInCourse(parentCourseId: string, courseId: string, topicId?: string, parentId?: string) {
  if (topicId && parentId && topicId === parentId) {
    throw errors.badRequest("A topic cannot be its own parent");
  }
  if (parentCourseId !== courseId) {
    throw errors.badRequest("Parent topic must belong to the same course");
  }
}

export function assertNotDepartmentRestricted(context: AuthContext, action: string) {
  if (context.departmentScope !== null) {
    throw errors.forbidden(`Department-scoped administrators cannot ${action}`);
  }
}

export function assertCanAssignRole(context: AuthContext, targetUserId: string) {
  if (context.userId === targetUserId && !context.isGlobal) {
    throw errors.forbidden("You cannot modify your own administrative roles");
  }
}

export function buildUniversityWhereScope(context: AuthContext, requestedUniversityId?: string) {
  if (context.universityScope === null) {
    return requestedUniversityId ? { universityId: requestedUniversityId } : {};
  }
  if (requestedUniversityId) {
    if (!context.universityScope.includes(requestedUniversityId)) {
      throw errors.forbidden("This university is outside your administrative scope");
    }
    return { universityId: requestedUniversityId };
  }
  return { universityId: { in: context.universityScope } };
}

export function buildDepartmentWhereScope(context: AuthContext, requestedDepartmentId?: string) {
  if (context.departmentScope === null) {
    return requestedDepartmentId ? { departmentId: requestedDepartmentId } : {};
  }
  if (requestedDepartmentId) {
    if (!context.departmentScope.includes(requestedDepartmentId)) {
      throw errors.forbidden("This department is outside your administrative scope");
    }
    return { departmentId: requestedDepartmentId };
  }
  return { departmentId: { in: context.departmentScope } };
}
