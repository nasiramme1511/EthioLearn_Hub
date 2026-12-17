import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { AuthContext } from "@/lib/auth/context";

const TEST_DATABASE_URL = process.env.TEST_DATABASE_URL;
const suite = TEST_DATABASE_URL ? describe : describe.skip;
const suffix = `admin-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;

suite("Milestone 7 administration workspaces: live database scope enforcement", () => {
  let prisma: import("@/generated/prisma/client").PrismaClient;
  let listAdminUsers: typeof import("@/modules/administration/services/governance-service").listAdminUsers;
  let updateAdminUserStatus: typeof import("@/modules/administration/services/governance-service").updateAdminUserStatus;
  let getAdminReport: typeof import("@/modules/administration/services/governance-service").getAdminReport;
  const ids = {
    universities: [] as string[],
    colleges: [] as string[],
    departments: [] as string[],
    courses: [] as string[],
    users: [] as string[],
    enrollments: [] as string[],
    exams: [] as string[],
    attempts: [] as string[],
    results: [] as string[],
  };
  let workspaceContext: AuthContext;

  beforeAll(async () => {
    process.env.DATABASE_URL = TEST_DATABASE_URL;
    const [{ prisma: client }, governance] = await Promise.all([
      import("@/lib/db/prisma"),
      import("@/modules/administration/services/governance-service"),
    ]);
    prisma = client;
    listAdminUsers = governance.listAdminUsers;
    updateAdminUserStatus = governance.updateAdminUserStatus;
    getAdminReport = governance.getAdminReport;

    const university = await prisma.university.create({
      data: { name: `${suffix} University`, shortName: suffix.slice(0, 10) },
    });
    ids.universities.push(university.id);
    const college = await prisma.college.create({
      data: { universityId: university.id, name: `${suffix} College`, code: `C-${suffix.slice(0, 12)}` },
    });
    ids.colleges.push(college.id);
    const departmentA = await prisma.department.create({
      data: {
        universityId: university.id,
        collegeId: college.id,
        name: `${suffix} Department A`,
        code: `A-${suffix.slice(0, 12)}`,
      },
    });
    const departmentB = await prisma.department.create({
      data: {
        universityId: university.id,
        collegeId: college.id,
        name: `${suffix} Department B`,
        code: `B-${suffix.slice(0, 12)}`,
      },
    });
    ids.departments.push(departmentA.id, departmentB.id);

    const userA = await prisma.user.create({
      data: { email: `${suffix}-a@example.test`, name: "Scoped user A", status: "ACTIVE" },
    });
    const userB = await prisma.user.create({
      data: { email: `${suffix}-b@example.test`, name: "Scoped user B", status: "ACTIVE" },
    });
    ids.users.push(userA.id, userB.id);
    for (const [user, department, tag] of [
      [userA, departmentA, "a"],
      [userB, departmentB, "b"],
    ] as const) {
      const enrollment = await prisma.studentEnrollment.create({
        data: {
          userId: user.id,
          universityId: university.id,
          departmentId: department.id,
          studentId: `${suffix}-${tag}`,
        },
      });
      ids.enrollments.push(enrollment.id);
      const course = await prisma.course.create({
        data: {
          universityId: university.id,
          departmentId: department.id,
          code: `${tag.toUpperCase()}-${suffix.slice(0, 10)}`,
          title: `${suffix} Course ${tag}`,
        },
      });
      ids.courses.push(course.id);
      const exam = await prisma.exam.create({
        data: {
          universityId: university.id,
          departmentId: department.id,
          courseId: course.id,
          title: `${suffix} Exam ${tag}`,
          status: "PUBLISHED",
          createdById: user.id,
        },
      });
      ids.exams.push(exam.id);
      const attempt = await prisma.examAttempt.create({
        data: {
          examId: exam.id,
          userId: user.id,
          universityId: university.id,
          seed: tag === "a" ? 1 : 2,
          status: "SUBMITTED",
          idempotencyKey: `${suffix}-${tag}`,
        },
      });
      ids.attempts.push(attempt.id);
      const result = await prisma.examResult.create({
        data: {
          attemptId: attempt.id,
          examId: exam.id,
          userId: user.id,
          totalMarks: 100,
          obtainedMarks: tag === "a" ? 25 : 95,
          percentage: tag === "a" ? 25 : 95,
          correctCount: tag === "a" ? 1 : 4,
          incorrectCount: 0,
          unansweredCount: 0,
          timeSpentSeconds: 60,
        },
      });
      ids.results.push(result.id);
    }

    workspaceContext = {
      userId: userA.id,
      email: userA.email,
      name: userA.name,
      roles: ["DEPARTMENT_ADMIN"],
      permissions: new Set(["users:read", "users:write", "analytics:read"]),
      universityScope: [university.id],
      departmentScope: [departmentA.id],
      isGlobal: false,
      sessionInvalidatedAt: null,
    };
  }, 120_000);

  afterAll(async () => {
    if (!prisma) return;
    await prisma.examResult.deleteMany({ where: { id: { in: ids.results } } });
    await prisma.examAttempt.deleteMany({ where: { id: { in: ids.attempts } } });
    await prisma.exam.deleteMany({ where: { id: { in: ids.exams } } });
    await prisma.course.deleteMany({ where: { id: { in: ids.courses } } });
    await prisma.studentEnrollment.deleteMany({ where: { id: { in: ids.enrollments } } });
    await prisma.user.deleteMany({ where: { id: { in: ids.users } } });
    await prisma.department.deleteMany({ where: { id: { in: ids.departments } } });
    await prisma.college.deleteMany({ where: { id: { in: ids.colleges } } });
    await prisma.university.deleteMany({ where: { id: { in: ids.universities } } });
    await prisma.$disconnect();
  }, 120_000);

  it("limits searches, user actions, and report aggregates to the assigned department", async () => {
    const users = await listAdminUsers(workspaceContext, {
      page: 1,
      limit: 20,
      status: "all",
      search: suffix,
    });
    expect(users.total).toBe(1);
    expect(users.items[0]?.email).toBe(`${suffix}-a@example.test`);

    await expect(
      updateAdminUserStatus(workspaceContext, ids.users[1]!, "SUSPENDED"),
    ).rejects.toMatchObject({ status: 403 });

    const report = await getAdminReport(workspaceContext);
    expect(report.examsByStatus).toEqual([{ status: "PUBLISHED", count: 1 }]);
    expect(report.results).toEqual({ totalCompleted: 1, averagePercentage: 25 });
  });
});
