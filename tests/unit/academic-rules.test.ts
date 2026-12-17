import { describe, expect, it } from "vitest";
import { requireDepartmentScope, type AuthContext } from "@/lib/auth/context";
import {
  assertCollegeInUniversity,
  assertDepartmentInUniversity,
  assertNotDepartmentRestricted,
  assertTopicParentInCourse,
  buildDepartmentWhereScope,
  buildUniversityWhereScope,
} from "@/modules/administration/domain/academic-rules";
import {
  assignDepartmentRoleSchema,
  createCollegeSchema,
  createCourseSchema,
  createTopicSchema,
} from "@/modules/administration/schemas/academic-schemas";

function makeContext(overrides: Partial<AuthContext> = {}): AuthContext {
  return {
    userId: "user-1",
    email: "user@example.com",
    name: "User",
    roles: ["DEPARTMENT_ADMIN"],
    permissions: new Set(["academic:read", "academic:write"]),
    universityScope: ["univ-1"],
    departmentScope: ["dept-1"],
    isGlobal: false,
    sessionInvalidatedAt: null,
    ...overrides,
  };
}

describe("academic hierarchy and scope rules", () => {
  it("rejects mismatched university-college and university-department relationships", () => {
    expect(() => assertCollegeInUniversity("univ-2", "univ-1")).toThrow("does not belong to the selected university");
    expect(() => assertDepartmentInUniversity("univ-2", "univ-1")).toThrow("does not belong to the selected university");
    expect(() => assertCollegeInUniversity("univ-1", "univ-1")).not.toThrow();
  });

  it("rejects cross-course and self-referential topic parents", () => {
    expect(() => assertTopicParentInCourse("course-2", "course-1")).toThrow("same course");
    expect(() => assertTopicParentInCourse("course-1", "course-1", "t1", "t1")).toThrow("cannot be its own parent");
    expect(() => assertTopicParentInCourse("course-1", "course-1", "t2", "t1")).not.toThrow();
  });

  it("enforces university and department scope", () => {
    const deptCtx = makeContext();
    expect(() => requireDepartmentScope(deptCtx, "univ-1", "dept-1")).not.toThrow();
    expect(() => requireDepartmentScope(deptCtx, "univ-1", "dept-2")).toThrow("outside your administrative scope");
    expect(() => requireDepartmentScope(deptCtx, "univ-2", "dept-1")).toThrow("outside your administrative scope");
    expect(() => assertNotDepartmentRestricted(deptCtx, "create colleges")).toThrow("Department-scoped administrators");

    const uniCtx = makeContext({ roles: ["UNIVERSITY_ADMIN"], departmentScope: null });
    expect(() => requireDepartmentScope(uniCtx, "univ-1", "dept-99")).not.toThrow();
    expect(() => requireDepartmentScope(uniCtx, "univ-2", "dept-1")).toThrow("outside your administrative scope");
  });

  it("builds scoped where clauses and rejects out-of-scope filters", () => {
    const deptCtx = makeContext();
    expect(buildUniversityWhereScope(deptCtx)).toEqual({ universityId: { in: ["univ-1"] } });
    expect(() => buildUniversityWhereScope(deptCtx, "univ-2")).toThrow("outside your administrative scope");
    expect(buildDepartmentWhereScope(deptCtx)).toEqual({ departmentId: { in: ["dept-1"] } });
    expect(() => buildDepartmentWhereScope(deptCtx, "dept-2")).toThrow("outside your administrative scope");
  });

  it("validates academic schemas and uppercases codes", () => {
    const college = createCollegeSchema.parse({
      universityId: "11111111-1111-4111-8111-111111111111",
      name: "College of Computing",
      code: "coc",
    });
    expect(college.code).toBe("COC");

    expect(() =>
      assignDepartmentRoleSchema.parse({ email: "x@y.com", roleKey: "SUPER_ADMIN" }),
    ).toThrow();

    const course = createCourseSchema.parse({
      universityId: "11111111-1111-4111-8111-111111111111",
      code: "cs101",
      title: "Intro to CS",
    });
    expect(course.code).toBe("CS101");

    const topic = createTopicSchema.parse({
      courseId: "22222222-2222-4222-8222-222222222222",
      name: "Algorithms",
      position: 2,
    });
    expect(topic.position).toBe(2);
  });
});
