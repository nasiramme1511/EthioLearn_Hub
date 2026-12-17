import { beforeEach, describe, expect, it, vi } from "vitest";
import type { AuthContext } from "@/lib/auth/context";
import * as service from "@/modules/administration/services/academic-admin-service";
import * as repo from "@/modules/administration/repositories/academic-admin-repository";
import { errors } from "@/lib/validation/errors";

const UNIV_1 = "11111111-1111-4111-8111-111111111111";
const UNIV_2 = "22222222-2222-4222-8222-222222222222";
const COL_1 = "33333333-3333-4333-8333-333333333333";
const COL_2 = "44444444-4444-4444-8444-444444444444";
const DEPT_1 = "55555555-5555-4555-8555-555555555555";
const DEPT_2 = "66666666-6666-4666-8666-666666666666";
const PROG_1 = "77777777-7777-4777-8777-777777777777";
const COURSE_1 = "88888888-8888-4888-8888-888888888888";
const COURSE_2 = "99999999-9999-4999-8999-999999999999";
const TOPIC_1 = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";

function ctx(overrides: Partial<AuthContext>): AuthContext {
  return {
    userId: "actor-1",
    email: "actor@ethiolearn.et",
    name: "Actor",
    roles: ["ADMIN"],
    permissions: new Set(["universities:read", "universities:write", "academic:read", "academic:write", "academic:publish", "users:write"]),
    universityScope: null,
    departmentScope: null,
    isGlobal: true,
    sessionInvalidatedAt: null,
    ...overrides,
  };
}

describe("academic administration RBAC, hierarchy, and tenant isolation", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it("blocks students from all academic administration services", async () => {
    const student = ctx({
      roles: ["STUDENT"],
      permissions: new Set(["questions:read", "exams:read"]),
      universityScope: [],
      departmentScope: [],
      isGlobal: false,
    });

    await expect(service.listUniversities(student, { page: 1, limit: 20, status: "all" })).rejects.toMatchObject({ status: 403 });
    await expect(service.listColleges(student, { page: 1, limit: 20, status: "all" })).rejects.toMatchObject({ status: 403 });
    await expect(service.listDepartments(student, { page: 1, limit: 20, status: "all" })).rejects.toMatchObject({ status: 403 });
    await expect(service.listCourses(student, { page: 1, limit: 20, status: "all" })).rejects.toMatchObject({ status: 403 });
  });

  it("isolates UNIVERSITY_ADMIN to their assigned university", async () => {
    const uniAdmin = ctx({
      roles: ["UNIVERSITY_ADMIN"],
      permissions: new Set(["universities:read", "academic:read", "academic:write", "academic:publish", "users:write"]),
      universityScope: [UNIV_1],
      departmentScope: null,
      isGlobal: false,
    });

    await expect(
      service.createUniversity(uniAdmin, { name: "New Uni", isActive: true }),
    ).rejects.toMatchObject({ status: 403 });

    await expect(service.getUniversity(uniAdmin, UNIV_2)).rejects.toMatchObject({ status: 403 });

    vi.spyOn(repo, "findCollegeById").mockResolvedValue({
      id: COL_2,
      universityId: UNIV_2,
      name: "Other College",
      code: "OTH",
      description: null,
      isActive: true,
      createdAt: new Date(),
      updatedAt: new Date(),
      deletedAt: null,
      university: { id: UNIV_2, name: "Other Univ", shortName: "OU" },
      departments: [],
      _count: { departments: 0 },
    });

    await expect(service.getCollege(uniAdmin, COL_2)).rejects.toMatchObject({ status: 403 });
    await expect(
      service.createDepartment(uniAdmin, {
        universityId: UNIV_1,
        collegeId: COL_2,
        name: "CS",
        code: "CS",
        isActive: true,
      }),
    ).rejects.toMatchObject({ status: 400 });
  });

  it("isolates DEPARTMENT_ADMIN to their assigned department and blocks college/uni mutations", async () => {
    const deptAdmin = ctx({
      roles: ["DEPARTMENT_ADMIN"],
      permissions: new Set(["academic:read", "academic:write", "academic:publish"]),
      universityScope: [UNIV_1],
      departmentScope: [DEPT_1],
      isGlobal: false,
    });

    await expect(
      service.createCollege(deptAdmin, { universityId: UNIV_1, name: "Col", code: "COL", isActive: true }),
    ).rejects.toMatchObject({ status: 403 });

    vi.spyOn(repo, "findDepartmentById").mockResolvedValue({
      id: DEPT_2,
      universityId: UNIV_1,
      collegeId: COL_1,
      name: "Other Dept",
      code: "OD",
      description: null,
      isActive: true,
      createdAt: new Date(),
      updatedAt: new Date(),
      deletedAt: null,
      university: { id: UNIV_1, name: "AAU", shortName: "AAU" },
      college: { id: COL_1, name: "CNCS", code: "CNCS" },
      programs: [],
      courses: [],
      userRoles: [],
      _count: { programs: 0, courses: 0, exams: 0 },
    });

    await expect(service.getDepartment(deptAdmin, DEPT_2)).rejects.toMatchObject({ status: 403 });
    await expect(
      service.createProgram(deptAdmin, {
        universityId: UNIV_1,
        departmentId: DEPT_2,
        name: "BSc Other",
        code: "BSC-O",
        durationYears: 4,
        isActive: true,
      }),
    ).rejects.toMatchObject({ status: 403 });
  });

  it("prevents CONTENT_MANAGER from publishing/unpublishing or assigning roles", async () => {
    const contentMgr = ctx({
      roles: ["CONTENT_MANAGER"],
      permissions: new Set(["academic:read", "academic:write", "questions:read", "questions:write"]),
      universityScope: [UNIV_1],
      departmentScope: [DEPT_1],
      isGlobal: false,
    });

    await expect(service.setCourseStatus(contentMgr, COURSE_1, false)).rejects.toMatchObject({ status: 403 });
    await expect(service.setTopicStatus(contentMgr, TOPIC_1, false)).rejects.toMatchObject({ status: 403 });
    await expect(
      service.assignDepartmentRole(contentMgr, DEPT_1, { email: "self@ethiolearn.et", roleKey: "DEPARTMENT_ADMIN" }),
    ).rejects.toMatchObject({ status: 403 });
  });

  it("rejects cross-course parent topics and duplicate course codes", async () => {
    const admin = ctx({});

    vi.spyOn(repo, "findCourseById").mockResolvedValue({
      id: COURSE_1,
      universityId: UNIV_1,
      departmentId: DEPT_1,
      code: "CS101",
      title: "Intro",
      description: null,
      creditHours: 3,
      level: 1,
      isFreshman: false,
      category: "EXIT",
      isActive: true,
      createdAt: new Date(),
      updatedAt: new Date(),
      deletedAt: null,
      university: { id: UNIV_1, name: "AAU", shortName: "AAU" },
      department: { id: DEPT_1, name: "CS", code: "CS" },
      programCourses: [],
      topics: [],
      _count: { topics: 0, questions: 0, exams: 0 },
    });

    vi.spyOn(repo, "findTopicById").mockResolvedValue({
      id: TOPIC_1,
      universityId: UNIV_1,
      courseId: COURSE_2,
      parentId: null,
      name: "Foreign Topic",
      description: null,
      position: 0,
      isActive: true,
      createdAt: new Date(),
      updatedAt: new Date(),
      deletedAt: null,
      university: { id: UNIV_1, name: "AAU", shortName: "AAU" },
      course: { id: COURSE_2, code: "CS202", title: "Other", universityId: UNIV_1, departmentId: DEPT_1 },
      parent: null,
      children: [],
      _count: { questions: 0, children: 0 },
    });

    await expect(
      service.createTopic(admin, {
        courseId: COURSE_1,
        parentId: TOPIC_1,
        name: "Child",
        position: 1,
        isActive: true,
      }),
    ).rejects.toMatchObject({ status: 400 });

    vi.spyOn(repo, "findDepartmentById").mockResolvedValue({
      id: DEPT_1,
      universityId: UNIV_1,
      collegeId: COL_1,
      name: "CS",
      code: "CS",
      description: null,
      isActive: true,
      createdAt: new Date(),
      updatedAt: new Date(),
      deletedAt: null,
      university: { id: UNIV_1, name: "AAU", shortName: "AAU" },
      college: { id: COL_1, name: "CNCS", code: "CNCS" },
      programs: [],
      courses: [],
      userRoles: [],
      _count: { programs: 0, courses: 0, exams: 0 },
    });
    vi.spyOn(repo, "findProgramsByIds").mockResolvedValue([{ id: PROG_1, universityId: UNIV_1, departmentId: DEPT_1 }]);
    vi.spyOn(repo, "createCourse").mockRejectedValue(errors.conflict("A course with this code already exists in this university"));

    await expect(
      service.createCourse(admin, {
        universityId: UNIV_1,
        departmentId: DEPT_1,
        code: "CS101",
        title: "Duplicate",
        creditHours: 3,
        isFreshman: false,
        category: "EXIT",
        programIds: [PROG_1],
        isActive: true,
      }),
    ).rejects.toMatchObject({ status: 409 });
  });
});
