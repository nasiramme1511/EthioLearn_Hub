import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { AuthContext } from "@/lib/auth/context";

/**
 * Live PostgreSQL integration coverage. The suite only runs when
 * TEST_DATABASE_URL points at a disposable database; the default `npm test`
 * run skips it so contributors are not forced to provision a second database.
 *
 * Prepare it with:
 *   createdb ethiolearn_test
 *   DATABASE_URL=$TEST_DATABASE_URL npx prisma migrate deploy
 *   TEST_DATABASE_URL=... npx vitest run tests/integration/milestone3-live-db.test.ts
 */
const TEST_DATABASE_URL = process.env.TEST_DATABASE_URL;
const suite = TEST_DATABASE_URL ? describe : describe.skip;

const suffix = `m3-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;

suite("Milestone 3 live database: discovery, authoring, isolation, and historical integrity", () => {
  let prisma: import("@/generated/prisma/client").PrismaClient;
  let examService: typeof import("@/modules/examinations/services/exam-admin-service");
  let questionService: typeof import("@/modules/questions/services/question-admin-service");
  let questionDiscovery: typeof import("@/modules/questions/services/question-discovery-service");
  let attemptService: typeof import("@/modules/examinations/services/attempt-service");

  const ids = {
    universities: [] as string[],
    colleges: [] as string[],
    departments: [] as string[],
    programs: [] as string[],
    courses: [] as string[],
    topics: [] as string[],
    users: [] as string[],
    questions: [] as string[],
    exams: [] as string[],
    sources: [] as string[],
    academicYears: [] as string[],
  };

  interface Fixtures {
    universityA: string;
    universityB: string;
    collegeA: string;
    collegeB: string;
    departmentA: string;
    departmentB: string;
    programA: string;
    programB: string;
    courseA: string;
    courseB: string;
    topicA: string;
    topicB: string;
    sourceA: string;
    sourceB: string;
    yearA: string;
    yearB: string;
    userAdminA: string;
    userAdminB: string;
    planId: string;
  }
  const fixtures = {} as Fixtures;
  let adminA: AuthContext;
  let contentA: AuthContext;
  let reviewerA: AuthContext;
  let adminB: AuthContext;

  function context(overrides: Partial<AuthContext>): AuthContext {
    return {
      userId: fixtures.userAdminA,
      email: "actor@example.test",
      name: "Actor",
      roles: ["UNIVERSITY_ADMIN"],
      permissions: new Set(),
      universityScope: [fixtures.universityA],
      departmentScope: null,
      isGlobal: false,
      sessionInvalidatedAt: null,
      ...overrides,
    };
  }

  beforeAll(async () => {
    process.env.DATABASE_URL = TEST_DATABASE_URL;
    const [{ prisma: client }, exam, question, discovery, attempt] = await Promise.all([
      import("@/lib/db/prisma"),
      import("@/modules/examinations/services/exam-admin-service"),
      import("@/modules/questions/services/question-admin-service"),
      import("@/modules/questions/services/question-discovery-service"),
      import("@/modules/examinations/services/attempt-service"),
    ]);
    prisma = client;
    examService = exam;
    questionService = question;
    questionDiscovery = discovery;
    attemptService = attempt;

    const plan = await prisma.plan.create({
      data: {
        key: `${suffix}-FREE`,
        name: "Test free plan",
        isDefault: true,
        isActive: true,
        features: {
          create: [
            { featureKey: "practice.questionsPerDay", limitValue: 100, period: "DAILY", isEnabled: true },
            { featureKey: "exams.archive", limitValue: null, isEnabled: true },
            { featureKey: "explanations.detailed", limitValue: null, isEnabled: true },
          ],
        },
      },
    });

    for (const key of ["A", "B"] as const) {
      const tag = key.toLowerCase();
      const university = await prisma.university.create({
        data: { name: `${suffix} University ${key}`, shortName: `U${key}` },
      });
      ids.universities.push(university.id);
      const college = await prisma.college.create({
        data: { universityId: university.id, name: `${suffix} College ${key}`, code: `COL-${tag}` },
      });
      ids.colleges.push(college.id);
      const department = await prisma.department.create({
        data: { universityId: university.id, collegeId: college.id, name: `${suffix} Department ${key}`, code: `DEP-${tag}` },
      });
      ids.departments.push(department.id);
      const program = await prisma.program.create({
        data: { universityId: university.id, departmentId: department.id, name: `${suffix} Program ${key}`, code: `PRG-${tag}` },
      });
      ids.programs.push(program.id);
      const course = await prisma.course.create({
        data: {
          universityId: university.id,
          departmentId: department.id,
          code: `C${tag}101`,
          title: `${suffix} Course ${key}`,
          category: "EXIT",
          isActive: true,
        },
      });
      ids.courses.push(course.id);
      const topic = await prisma.topic.create({
        data: { universityId: university.id, courseId: course.id, name: `${suffix} Topic ${key}`, position: 0 },
      });
      ids.topics.push(topic.id);
      const source = await prisma.questionSource.create({
        data: { universityId: university.id, name: `${suffix} Source ${key}`, kind: "ORIGINAL_PRACTICE" },
      });
      ids.sources.push(source.id);
      const year = await prisma.academicYear.create({
        data: { universityId: university.id, year: 2026, label: `2026 ${key}` },
      });
      ids.academicYears.push(year.id);

      const user = await prisma.user.create({
        data: { email: `${suffix}-admin-${tag}@example.test`, name: `Admin ${key}`, status: "ACTIVE" },
      });
      ids.users.push(user.id);
      Object.assign(fixtures, {
        [`university${key}`]: university.id,
        [`college${key}`]: college.id,
        [`department${key}`]: department.id,
        [`program${key}`]: program.id,
        [`course${key}`]: course.id,
        [`topic${key}`]: topic.id,
        [`source${key}`]: source.id,
        [`year${key}`]: year.id,
        [`userAdmin${key}`]: user.id,
      });
    }
    fixtures.planId = plan.id;

    adminA = context({
      userId: fixtures.userAdminA,
      permissions: new Set(["exams:read", "exams:write", "questions:read"]),
    });
    contentA = context({
      userId: fixtures.userAdminA,
      roles: ["CONTENT_MANAGER"],
      permissions: new Set(["questions:read", "questions:write"]),
      departmentScope: [fixtures.departmentA],
    });
    reviewerA = context({
      userId: fixtures.userAdminA,
      roles: ["QUESTION_REVIEWER"],
      permissions: new Set(["questions:read", "questions:review"]),
      departmentScope: [fixtures.departmentA],
    });
    adminB = context({
      userId: fixtures.userAdminB,
      permissions: new Set(["exams:read", "exams:write", "questions:read", "questions:write", "questions:review"]),
      universityScope: [fixtures.universityB],
    });
  }, 120_000);

  afterAll(async () => {
    if (!prisma) return;
    const questionIds = ids.questions;
    const examIds = ids.exams;
    await prisma.examResult.deleteMany({ where: { examId: { in: examIds } } });
    await prisma.attemptAnswer.deleteMany({ where: { attempt: { examId: { in: examIds } } } });
    await prisma.attemptEvent.deleteMany({ where: { attempt: { examId: { in: examIds } } } });
    await prisma.examAttempt.deleteMany({ where: { examId: { in: examIds } } });
    await prisma.bookmark.deleteMany({
      where: { OR: [{ questionId: { in: questionIds } }, { examId: { in: examIds } }] },
    });
    await prisma.examQuestion.deleteMany({ where: { examId: { in: examIds } } });
    await prisma.exam.deleteMany({ where: { id: { in: examIds } } });
    await prisma.questionVersion.deleteMany({ where: { questionId: { in: questionIds } } });
    await prisma.questionReview.deleteMany({ where: { questionId: { in: questionIds } } });
    await prisma.questionTag.deleteMany({ where: { questionId: { in: questionIds } } });
    await prisma.questionExplanation.deleteMany({ where: { questionId: { in: questionIds } } });
    await prisma.questionOption.deleteMany({ where: { questionId: { in: questionIds } } });
    await prisma.question.deleteMany({ where: { id: { in: questionIds } } });
    await prisma.tag.deleteMany({ where: { name: { startsWith: suffix } } });
    await prisma.questionSource.deleteMany({ where: { id: { in: ids.sources } } });
    await prisma.topic.deleteMany({ where: { id: { in: ids.topics } } });
    await prisma.programCourse.deleteMany({ where: { courseId: { in: ids.courses } } });
    await prisma.course.deleteMany({ where: { id: { in: ids.courses } } });
    await prisma.program.deleteMany({ where: { id: { in: ids.programs } } });
    await prisma.semester.deleteMany({ where: { academicYearId: { in: ids.academicYears } } });
    await prisma.academicYear.deleteMany({ where: { id: { in: ids.academicYears } } });
    await prisma.department.deleteMany({ where: { id: { in: ids.departments } } });
    await prisma.college.deleteMany({ where: { id: { in: ids.colleges } } });
    await prisma.auditLog.deleteMany({ where: { actorId: { in: ids.users } } });
    await prisma.learningActivity.deleteMany({ where: { userId: { in: ids.users } } });
    await prisma.dailyProgress.deleteMany({ where: { userId: { in: ids.users } } });
    await prisma.usageRecord.deleteMany({ where: { userId: { in: ids.users } } });
    await prisma.user.deleteMany({ where: { id: { in: ids.users } } });
    await prisma.university.deleteMany({ where: { id: { in: ids.universities } } });
    await prisma.plan.deleteMany({ where: { id: fixtures.planId } });
    await prisma.$disconnect();
  }, 120_000);

  it("creates tenant-scoped questions and rejects cross-tenant or cross-course input", async () => {
    const created = await questionService.createQuestion(contentA, {
      courseId: fixtures.courseA,
      topicId: fixtures.topicA,
      type: "SINGLE_CHOICE",
      difficulty: "EASY",
      text: `${suffix} Which protocol secures the web?`,
      points: 1,
      tags: [`${suffix}-http`],
      options: [
        { text: "HTTP", isCorrect: false },
        { text: "HTTPS", isCorrect: true },
      ],
      explanation: "HTTPS is HTTP over TLS.",
    });
    ids.questions.push(created.id);
    expect(created.status).toBe("DRAFT");
    expect(created.correctText).toBeNull();
    expect(created.correctBoolean).toBeNull();

    await expect(
      questionService.createQuestion(contentA, {
        courseId: fixtures.courseB,
        type: "SINGLE_CHOICE",
        difficulty: "EASY",
        text: `${suffix} Foreign course question`,
        points: 1,
        tags: [],
        options: [
          { text: "A", isCorrect: true },
          { text: "B", isCorrect: false },
        ],
      }),
    ).rejects.toMatchObject({ status: 403 });

    await expect(
      questionService.createQuestion(contentA, {
        courseId: fixtures.courseA,
        topicId: fixtures.topicB,
        type: "SINGLE_CHOICE",
        difficulty: "EASY",
        text: `${suffix} Cross-course topic question`,
        points: 1,
        tags: [],
        options: [
          { text: "A", isCorrect: true },
          { text: "B", isCorrect: false },
        ],
      }),
    ).rejects.toMatchObject({ status: 400 });

    await expect(questionService.getQuestion(adminB, created.id)).rejects.toMatchObject({ status: 403 });
  });

  it("runs the review workflow and exposes only safe student projections", async () => {
    const questionId = ids.questions[0]!;
    await questionService.changeQuestionStatus(contentA, questionId, { action: "submit" });
    let detail = await questionService.getQuestion(reviewerA, questionId);
    expect(detail.status).toBe("PENDING_REVIEW");

    await expect(
      questionService.reviewQuestion(adminB, questionId, { decision: "APPROVE" }),
    ).rejects.toMatchObject({ status: 403 });

    await questionService.reviewQuestion(reviewerA, questionId, { decision: "APPROVE", comment: "Looks good" });
    await questionService.changeQuestionStatus(reviewerA, questionId, { action: "publish" });
    detail = await questionService.getQuestion(reviewerA, questionId);
    expect(detail.status).toBe("PUBLISHED");

    const bank = await questionDiscovery.searchQuestionBank({
      page: 1,
      limit: 10,
      sort: "newest",
      universityId: fixtures.universityA,
      search: suffix,
    });
    expect(bank.total).toBe(1);
    const serialized = JSON.stringify(bank.items);
    expect(serialized).not.toContain("isCorrect");
    expect(serialized).not.toContain("correctText");
    expect(serialized).not.toContain("correctBoolean");
    expect(serialized).not.toContain("explanations");

    const studentDetail = await questionDiscovery.getQuestionBankDetail(questionId);
    expect(JSON.stringify(studentDetail)).not.toContain("isCorrect");
    expect(studentDetail.options).toHaveLength(2);

    const draft = await prisma.question.create({
      data: {
        universityId: fixtures.universityA,
        courseId: fixtures.courseA,
        createdById: fixtures.userAdminA,
        type: "SINGLE_CHOICE",
        status: "DRAFT",
        text: `${suffix} Unpublished draft question`,
        fingerprint: `${suffix}|draft|1`,
        points: 1,
        options: {
          create: [
            { position: 0, text: "A", isCorrect: true },
            { position: 1, text: "B", isCorrect: false },
          ],
        },
      },
    });
    ids.questions.push(draft.id);
    await expect(questionDiscovery.getQuestionBankDetail(draft.id)).rejects.toMatchObject({ status: 404 });
  });

  it("associates questions with per-exam marks, prevents duplicates, and enforces publish rules", async () => {
    const exam = await examService.createExam(adminA, {
      universityId: fixtures.universityA,
      departmentId: fixtures.departmentA,
      courseId: fixtures.courseA,
      academicYearId: fixtures.yearA,
      category: "EXIT",
      title: `${suffix} Sample exit examination`,
      description: "Original sample content",
      durationMinutes: 30,
      isPremium: false,
      accessPolicy: "PUBLIC",
      startsAt: null,
      endsAt: null,
    });
    ids.exams.push(exam.id);

    await expect(
      examService.createExam(adminA, {
        universityId: fixtures.universityA,
        courseId: fixtures.courseB,
        category: "EXIT",
        title: `${suffix} Cross-tenant exam`,
        durationMinutes: 30,
        isPremium: false,
        accessPolicy: "PUBLIC",
        startsAt: null,
        endsAt: null,
      }),
    ).rejects.toMatchObject({ status: 400 });

    const link = await examService.addExamQuestion(adminA, exam.id, {
      questionId: ids.questions[0]!,
      points: 5,
    });
    expect(link.points).toBe(5);
    let detail = await examService.getExam(adminA, exam.id);
    expect(detail.totalMarks).toBe(5);
    expect(detail.questionCount).toBe(1);

    await examService.updateExamQuestion(adminA, exam.id, link.id, { points: 7 });
    detail = await examService.getExam(adminA, exam.id);
    expect(detail.totalMarks).toBe(7);
    await examService.updateExamQuestion(adminA, exam.id, link.id, { points: 5 });
    detail = await examService.getExam(adminA, exam.id);
    expect(detail.totalMarks).toBe(5);
    await expect(
      examService.updateExamQuestion(adminB, exam.id, link.id, { points: 9 }),
    ).rejects.toMatchObject({ status: 403 });

    await expect(
      examService.addExamQuestion(adminA, exam.id, { questionId: ids.questions[0]! }),
    ).rejects.toMatchObject({ status: 409 });

    const foreignQuestion = await prisma.question.create({
      data: {
        universityId: fixtures.universityB,
        courseId: fixtures.courseB,
        createdById: fixtures.userAdminB,
        type: "SINGLE_CHOICE",
        status: "PUBLISHED",
        text: `${suffix} Foreign published question`,
        fingerprint: `${suffix}|foreign|1`,
        points: 1,
        options: {
          create: [
            { position: 0, text: "A", isCorrect: true },
            { position: 1, text: "B", isCorrect: false },
          ],
        },
      },
    });
    ids.questions.push(foreignQuestion.id);
    await expect(
      examService.addExamQuestion(adminA, exam.id, { questionId: foreignQuestion.id }),
    ).rejects.toMatchObject({ status: 400 });

    await examService.changeExamStatus(adminA, exam.id, { action: "submit" });
    await examService.changeExamStatus(adminA, exam.id, { action: "publish" });
    detail = await examService.getExam(adminA, exam.id);
    expect(detail.status).toBe("PUBLISHED");
    expect(detail.publishedAt).not.toBeNull();

    await expect(
      examService.addExamQuestion(adminA, exam.id, { questionId: foreignQuestion.id }),
    ).rejects.toMatchObject({ status: 409 });
    await expect(examService.getExam(adminB, exam.id)).rejects.toMatchObject({ status: 403 });
  });

  it("preserves the attempt snapshot when question content changes and grades with exam marks", async () => {
    const examId = ids.exams[0]!;
    const questionId = ids.questions[0]!;
    const original = await prisma.question.findUniqueOrThrow({
      where: { id: questionId },
      include: { options: { orderBy: { position: "asc" } } },
    });
    const correctOptionId = original.options.find((option) => option.isCorrect)!.id;

    const started = await attemptService.startAttempt(fixtures.userAdminA, examId, "TIMED");
    const state = await attemptService.getAttemptState(started.attemptId, fixtures.userAdminA);
    expect(state.questions[0]!.points).toBe(5);
    expect(state.questions[0]!.text).toContain("protocol secures");

    await attemptService.saveAnswer({
      attemptId: started.attemptId,
      userId: fixtures.userAdminA,
      questionId,
      selectedOptionIds: [correctOptionId],
    });

    // Simulate a direct content mutation (for example an emergency data fix)
    // after the attempt started. Snapshot-backed presentation and grading must
    // remain anchored to what the candidate actually saw.
    await prisma.question.update({ where: { id: questionId }, data: { text: `${suffix} MUTATED PROMPT` } });
    await prisma.questionOption.update({
      where: { id: correctOptionId },
      data: { text: "MUTATED CORRECT OPTION" },
    });

    const afterMutation = await attemptService.getAttemptState(started.attemptId, fixtures.userAdminA);
    expect(afterMutation.questions[0]!.text).not.toContain("MUTATED");
    expect(JSON.stringify(afterMutation.questions)).not.toContain("isCorrect");

    const submission = await attemptService.submitAttempt(started.attemptId, fixtures.userAdminA);
    const result = await prisma.examResult.findUniqueOrThrow({ where: { id: submission.resultId! } });
    expect(result.totalMarks).toBe(5);
    expect(result.obtainedMarks).toBe(5);
    expect(result.percentage).toBe(100);
    expect(result.correctCount).toBe(1);
  });
});
