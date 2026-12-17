import { beforeEach, describe, expect, it, vi } from "vitest";
import { canAccessAdminWorkspace, type AuthContext } from "@/lib/auth/context";
import * as govRepo from "@/modules/administration/repositories/governance-repository";
import * as govService from "@/modules/administration/services/governance-service";

const UNIV_1 = "11111111-1111-4111-8111-111111111111";
const UNIV_2 = "22222222-2222-4222-8222-222222222222";
const USER_TARGET = "33333333-3333-4333-8333-333333333333";
const DEPT_1 = "44444444-4444-4444-8444-444444444444";
const DEPT_2 = "55555555-5555-4555-8555-555555555555";

function makeCtx(overrides: Partial<AuthContext>): AuthContext {
  return {
    userId: "actor-1",
    email: "actor@ethiolearn.et",
    name: "Actor",
    roles: ["UNIVERSITY_ADMIN"],
    permissions: new Set(["users:read", "users:write", "academic:read", "academic:write"]),
    universityScope: [UNIV_1],
    departmentScope: null,
    isGlobal: false,
    sessionInvalidatedAt: null,
    ...overrides,
  };
}

describe("Milestone 7 admin governance RBAC and tenant isolation", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it("controls workspace access by role permissions", () => {
    const student = makeCtx({
      roles: ["STUDENT"],
      permissions: new Set(["questions:read", "exams:read"]),
      universityScope: [],
    });
    const moderator = makeCtx({
      roles: ["QUESTION_REVIEWER"],
      permissions: new Set(["questions:read", "questions:review"]),
    });
    const superAdmin = makeCtx({
      roles: ["SUPER_ADMIN"],
      permissions: new Set(["platform:manage"]),
      universityScope: null,
      isGlobal: true,
    });
    const supportAgent = makeCtx({
      roles: ["SUPPORT_AGENT"],
      permissions: new Set(["users:read", "tickets:manage"]),
      universityScope: null,
      departmentScope: null,
      isGlobal: true,
    });

    expect(canAccessAdminWorkspace(student)).toBe(false);
    expect(canAccessAdminWorkspace(moderator)).toBe(true);
    expect(canAccessAdminWorkspace(superAdmin)).toBe(true);
    expect(canAccessAdminWorkspace(supportAgent)).toBe(true);
  });

  it("prevents privilege escalation and cross-university user management", async () => {
    const uniAdmin = makeCtx({});

    await expect(
      govService.assignAdminUserRole(uniAdmin, USER_TARGET, { roleKey: "SUPER_ADMIN" }),
    ).rejects.toMatchObject({ status: 403 });

    await expect(
      govService.assignAdminUserRole(uniAdmin, USER_TARGET, { roleKey: "ADMIN" }),
    ).rejects.toMatchObject({ status: 403 });

    await expect(
      govService.assignAdminUserRole(uniAdmin, USER_TARGET, {
        roleKey: "CONTENT_MANAGER",
        universityId: UNIV_2,
      }),
    ).rejects.toMatchObject({ status: 403 });

    vi.spyOn(govRepo, "findUserForAdmin").mockResolvedValue({
      id: USER_TARGET,
      email: "other@u2.edu.et",
      name: "Other",
      status: "ACTIVE",
      universityId: UNIV_2,
      roles: [],
      enrollments: [{ universityId: UNIV_2, departmentId: DEPT_2 }],
    });

    await expect(
      govService.updateAdminUserStatus(uniAdmin, USER_TARGET, "SUSPENDED"),
    ).rejects.toMatchObject({ status: 403 });

    await expect(
      govService.updateAdminUserStatus(uniAdmin, uniAdmin.userId, "SUSPENDED"),
    ).rejects.toMatchObject({ status: 403 });
  });

  it("passes department scope into user queries and refuses cross-department user actions", async () => {
    const deptAdmin = makeCtx({
      roles: ["DEPARTMENT_ADMIN"],
      permissions: new Set(["users:read", "users:write"]),
      universityScope: [UNIV_1],
      departmentScope: [DEPT_1],
    });
    await expect(
      govService.assignAdminUserRole(deptAdmin, USER_TARGET, {
        roleKey: "UNIVERSITY_ADMIN",
        universityId: UNIV_1,
      }),
    ).rejects.toMatchObject({ status: 403 });
    await expect(
      govService.assignAdminUserRole(deptAdmin, USER_TARGET, {
        roleKey: "DEPARTMENT_ADMIN",
        universityId: UNIV_1,
      }),
    ).rejects.toMatchObject({ status: 400 });

    const listSpy = vi.spyOn(govRepo, "listUsers").mockResolvedValue({ items: [], total: 0 });

    await govService.listAdminUsers(deptAdmin, {
      page: 1,
      limit: 20,
      status: "all",
      search: "student",
    });
    expect(listSpy).toHaveBeenCalledWith(
      expect.objectContaining({
        universityScope: [UNIV_1],
        departmentScope: [DEPT_1],
        search: "student",
      }),
    );

    vi.spyOn(govRepo, "findUserForAdmin").mockResolvedValue({
      id: USER_TARGET,
      email: "other-department@u1.edu.et",
      name: "Other department user",
      status: "ACTIVE",
      universityId: UNIV_1,
      roles: [],
      enrollments: [{ universityId: UNIV_1, departmentId: DEPT_2 }],
    });
    await expect(
      govService.updateAdminUserStatus(deptAdmin, USER_TARGET, "SUSPENDED"),
    ).rejects.toMatchObject({ status: 403 });
  });

  it("returns only approval types authorized for the current role", async () => {
    const reviewer = makeCtx({
      roles: ["QUESTION_REVIEWER"],
      permissions: new Set(["questions:read", "questions:review"]),
      departmentScope: [DEPT_1],
    });
    const approvalsSpy = vi.spyOn(govRepo, "listPendingApprovals").mockResolvedValue({
      questions: [],
      materials: [],
    });

    await govService.listPendingApprovals(reviewer);
    expect(approvalsSpy).toHaveBeenCalledWith([UNIV_1], [DEPT_1], {
      questions: true,
      materials: false,
    });
  });

  it("does not grant analytics reports through academic read permission alone", async () => {
    const contentManager = makeCtx({
      roles: ["CONTENT_MANAGER"],
      permissions: new Set(["academic:read", "questions:read", "materials:write"]),
    });

    await expect(govService.getAdminReport(contentManager)).rejects.toMatchObject({ status: 403 });
  });

  it("blocks department-wide audit access and university-wide announcements for department admins", async () => {
    const deptAdmin = makeCtx({
      roles: ["DEPARTMENT_ADMIN"],
      permissions: new Set(["audit:read", "academic:write", "users:write"]),
      departmentScope: [DEPT_1],
    });

    await expect(
      govService.listAuditLogs(deptAdmin, { page: 1, limit: 25 }),
    ).rejects.toMatchObject({ status: 403 });
    await expect(
      govService.createAnnouncement(deptAdmin, {
        title: "Department notice",
        body: "This would reach users outside the department",
        type: "INFO",
        universityId: UNIV_1,
      }),
    ).rejects.toMatchObject({ status: 403 });
  });

  it("restricts platform settings and global announcements to central admins", async () => {
    const uniAdmin = makeCtx({
      permissions: new Set(["settings:write", "users:write", "academic:write", "audit:read"]),
    });

    await expect(govService.listSettings(uniAdmin)).rejects.toMatchObject({ status: 403 });
    await expect(
      govService.upsertSetting(uniAdmin, { key: "site.name", type: "STRING", value: "X" }),
    ).rejects.toMatchObject({ status: 403 });

    await expect(
      govService.createAnnouncement(uniAdmin, {
        title: "Global notice",
        body: "Hello all universities",
        type: "INFO",
        universityId: null,
      }),
    ).rejects.toMatchObject({ status: 403 });

    await expect(
      govService.listAuditLogs(uniAdmin, { page: 1, limit: 25, universityId: UNIV_2 }),
    ).rejects.toMatchObject({ status: 403 });
  });
});
