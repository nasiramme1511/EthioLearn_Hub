import { beforeEach, describe, expect, it, vi } from "vitest";
import * as attemptService from "@/modules/examinations/services/attempt-service";
import * as attemptRepo from "@/modules/examinations/repositories/attempt-repository";
import * as catalogService from "@/modules/academic/services/catalog-service";
import * as entitlementService from "@/modules/subscriptions/services/entitlement-service";

const entitlementMocks = vi.hoisted(() => ({
  assertExamAccess: vi.fn(),
  assertFeature: vi.fn(),
  consumeFeature: vi.fn(),
  getEntitlements: vi.fn(),
  releaseFeature: vi.fn(),
  FEATURE_KEYS: {
    practicePerDay: "practice.questionsPerDay",
    fullArchive: "exams.archive",
    detailedExplanations: "explanations.detailed",
  },
}));

vi.mock("@/modules/subscriptions/services/entitlement-service", () => entitlementMocks);

const EXAM_ID = "11111111-1111-4111-8111-111111111111";
const ATTEMPT_ID = "22222222-2222-4222-8222-222222222222";
const USER_ID = "33333333-3333-4333-8333-333333333333";
const Q1 = "44444444-4444-4444-8444-444444444444";
const Q2 = "55555555-5555-4555-8555-555555555555";
const TOPIC_A = "66666666-6666-4666-8666-666666666666";

describe("examination attempt security, timing, autosave, and submission", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    entitlementMocks.assertExamAccess.mockResolvedValue(true);
    entitlementMocks.assertFeature.mockResolvedValue({});
    entitlementMocks.consumeFeature.mockResolvedValue({});
    entitlementMocks.getEntitlements.mockResolvedValue({ features: {} });
    entitlementMocks.releaseFeature.mockResolvedValue(undefined);
  });

  it("rejects answers after server deadline (deadline manipulation protection)", async () => {
    vi.spyOn(attemptRepo, "findAttempt").mockResolvedValue({
      id: ATTEMPT_ID,
      examId: EXAM_ID,
      userId: USER_ID,
      universityId: "u1",
      mode: "TIMED",
      status: "IN_PROGRESS",
      seed: 1,
      startedAt: new Date("2026-12-15T10:00:00Z"),
      deadlineAt: new Date("2020-01-01T00:00:00Z"),
      submittedAt: null,
      timeSpentSeconds: 0,
      currentQuestionId: Q1,
      presentation: { version: 1, seed: 1, questionOrder: [Q1], optionOrder: { [Q1]: ["o1"] } },
      questionSnapshot: null,
      idempotencyKey: "k1",
      createdAt: new Date(),
      updatedAt: new Date(),
      exam: { id: EXAM_ID, title: "Test", courseId: "c1", passMarkPercent: 50, course: { code: "CS1", title: "CS" }, university: { name: "AAU" } },
      answers: [],
    } as unknown as Awaited<ReturnType<typeof attemptRepo.findAttempt>>);

    await expect(
      attemptService.saveAnswer({
        attemptId: ATTEMPT_ID,
        userId: USER_ID,
        questionId: Q1,
        selectedOptionIds: [],
      }),
    ).rejects.toMatchObject({ status: 409, code: "EXAM_CLOSED" });
  });

  it("does not persist a first practice answer when the daily quota is exhausted", async () => {
    vi.spyOn(attemptRepo, "findAttempt").mockResolvedValue({
      id: ATTEMPT_ID,
      examId: EXAM_ID,
      userId: USER_ID,
      mode: "PRACTICE",
      status: "IN_PROGRESS",
      deadlineAt: null,
      presentation: { version: 1, seed: 1, questionOrder: [Q1], optionOrder: { [Q1]: [] } },
      questionSnapshot: null,
      answers: [],
    } as unknown as Awaited<ReturnType<typeof attemptRepo.findAttempt>>);
    vi.spyOn(attemptRepo, "findStudentQuestions").mockResolvedValue([
      { id: Q1, text: "Sample practice", type: "TRUE_FALSE", points: 1, options: [] },
    ]);
    vi.spyOn(entitlementService, "consumeFeature").mockRejectedValue(
      Object.assign(new Error("quota exhausted"), { status: 403 }),
    );
    const save = vi.spyOn(attemptRepo, "saveAnswerWithGuard");

    await expect(attemptService.saveAnswer({
      attemptId: ATTEMPT_ID,
      userId: USER_ID,
      questionId: Q1,
      selectedOptionIds: [],
      booleanAnswer: true,
    })).rejects.toMatchObject({ status: 403 });
    expect(save).not.toHaveBeenCalled();
  });

  it("releases a reserved practice quota when answer persistence fails", async () => {
    vi.spyOn(attemptRepo, "findAttempt").mockResolvedValue({
      id: ATTEMPT_ID,
      examId: EXAM_ID,
      userId: USER_ID,
      mode: "PRACTICE",
      status: "IN_PROGRESS",
      deadlineAt: null,
      presentation: { version: 1, seed: 1, questionOrder: [Q1], optionOrder: { [Q1]: [] } },
      questionSnapshot: null,
      answers: [],
    } as unknown as Awaited<ReturnType<typeof attemptRepo.findAttempt>>);
    vi.spyOn(attemptRepo, "findStudentQuestions").mockResolvedValue([
      { id: Q1, text: "Sample practice", type: "TRUE_FALSE", points: 1, options: [] },
    ]);
    vi.spyOn(entitlementService, "consumeFeature").mockResolvedValue({} as Awaited<ReturnType<typeof entitlementService.getEntitlements>>);
    const saveError = new Error("revision conflict");
    vi.spyOn(attemptRepo, "saveAnswerWithGuard").mockRejectedValue(saveError);
    const release = vi.spyOn(entitlementService, "releaseFeature").mockResolvedValue();

    await expect(attemptService.saveAnswer({
      attemptId: ATTEMPT_ID,
      userId: USER_ID,
      questionId: Q1,
      selectedOptionIds: [],
      booleanAnswer: true,
    })).rejects.toBe(saveError);
    expect(release).toHaveBeenCalledWith(
      USER_ID,
      entitlementService.FEATURE_KEYS.practicePerDay,
      expect.any(String),
    );
  });

  it("does not charge practice quota twice for an already answered question", async () => {
    vi.spyOn(attemptRepo, "findAttempt").mockResolvedValue({
      id: ATTEMPT_ID,
      examId: EXAM_ID,
      userId: USER_ID,
      mode: "PRACTICE",
      status: "IN_PROGRESS",
      deadlineAt: null,
      presentation: { version: 1, seed: 1, questionOrder: [Q1], optionOrder: { [Q1]: [] } },
      questionSnapshot: null,
      answers: [{ questionId: Q1, selectedOptionIds: [], textAnswer: null, booleanAnswer: true }],
    } as unknown as Awaited<ReturnType<typeof attemptRepo.findAttempt>>);
    vi.spyOn(attemptRepo, "findStudentQuestions").mockResolvedValue([
      { id: Q1, text: "Sample practice", type: "TRUE_FALSE", points: 1, options: [] },
    ]);
    vi.spyOn(attemptRepo, "saveAnswerWithGuard").mockResolvedValue({
      wasAnswered: true,
      isAnswered: true,
      revision: 2,
      savedAt: new Date(),
    } as Awaited<ReturnType<typeof attemptRepo.saveAnswerWithGuard>>);
    const consume = vi.spyOn(entitlementService, "consumeFeature");
    vi.spyOn(attemptRepo, "createEvent").mockResolvedValue({} as Awaited<ReturnType<typeof attemptRepo.createEvent>>);

    await attemptService.saveAnswer({
      attemptId: ATTEMPT_ID,
      userId: USER_ID,
      questionId: Q1,
      selectedOptionIds: [],
      booleanAnswer: false,
    });
    expect(consume).not.toHaveBeenCalled();
  });

  it("refunds a reserved quota when a concurrent request already saved the answer", async () => {
    vi.spyOn(attemptRepo, "findAttempt").mockResolvedValue({
      id: ATTEMPT_ID,
      examId: EXAM_ID,
      userId: USER_ID,
      mode: "PRACTICE",
      status: "IN_PROGRESS",
      deadlineAt: null,
      presentation: { version: 1, seed: 1, questionOrder: [Q1], optionOrder: { [Q1]: [] } },
      questionSnapshot: null,
      answers: [],
    } as unknown as Awaited<ReturnType<typeof attemptRepo.findAttempt>>);
    vi.spyOn(attemptRepo, "findStudentQuestions").mockResolvedValue([
      { id: Q1, text: "Sample practice", type: "TRUE_FALSE", points: 1, options: [] },
    ]);
    vi.spyOn(entitlementService, "consumeFeature").mockResolvedValue({} as Awaited<ReturnType<typeof entitlementService.getEntitlements>>);
    vi.spyOn(attemptRepo, "saveAnswerWithGuard").mockResolvedValue({
      wasAnswered: true,
      isAnswered: true,
      revision: 1,
      savedAt: new Date(),
    } as Awaited<ReturnType<typeof attemptRepo.saveAnswerWithGuard>>);
    const release = vi.spyOn(entitlementService, "releaseFeature").mockResolvedValue();
    vi.spyOn(attemptRepo, "createEvent").mockResolvedValue({} as Awaited<ReturnType<typeof attemptRepo.createEvent>>);

    await attemptService.saveAnswer({
      attemptId: ATTEMPT_ID,
      userId: USER_ID,
      questionId: Q1,
      selectedOptionIds: [],
      booleanAnswer: true,
    });
    expect(entitlementService.consumeFeature).toHaveBeenCalledOnce();
    expect(release).toHaveBeenCalledOnce();
  });

  it("prevents duplicate submissions and returns existing resultId", async () => {
    vi.spyOn(attemptRepo, "findAttempt").mockResolvedValue({
      id: ATTEMPT_ID,
      examId: EXAM_ID,
      userId: USER_ID,
      status: "SUBMITTED",
      answers: [],
    } as unknown as Awaited<ReturnType<typeof attemptRepo.findAttempt>>);
    vi.spyOn(attemptRepo, "findResultByAttempt").mockResolvedValue({ id: "res-1" });

    const result = await attemptService.submitAttempt(ATTEMPT_ID, USER_ID);
    expect(result).toEqual({ resultId: "res-1", duplicate: true });
  });

  it("rejects practice feedback in TIMED mode (anti-answer-leakage)", async () => {
    vi.spyOn(attemptRepo, "findAttempt").mockResolvedValue({
      id: ATTEMPT_ID,
      examId: EXAM_ID,
      userId: USER_ID,
      mode: "TIMED",
      status: "IN_PROGRESS",
      answers: [],
    } as unknown as Awaited<ReturnType<typeof attemptRepo.findAttempt>>);

    await expect(
      attemptService.checkPracticeAnswer({
        attemptId: ATTEMPT_ID,
        userId: USER_ID,
        questionId: Q1,
        submitted: true,
      }),
    ).rejects.toMatchObject({ status: 400 });
  });

  it("supports topic-based practice filtering and rejects empty topic", async () => {
    vi.spyOn(catalogService, "getExamDetail").mockResolvedValue({
      id: EXAM_ID,
      title: "Exit Exam",
      availability: "AVAILABLE",
      isPremium: false,
      category: "EXIT",
      accessPolicy: "PUBLIC",
      durationMinutes: 45,
      retakeCooldownHours: null,
      university: { id: "u1", name: "AAU", shortName: "AAU" },
    } as unknown as Awaited<ReturnType<typeof catalogService.getExamDetail>>);
    vi.spyOn(entitlementService, "assertExamAccess").mockResolvedValue(true);
    vi.spyOn(attemptRepo, "findLastSubmittedAttempt").mockResolvedValue(null);
    vi.spyOn(attemptRepo, "findActiveAttemptByPrefix").mockResolvedValue(null);
    vi.spyOn(attemptRepo, "findQuestionSnapshot").mockResolvedValue([
      {
        id: Q1,
        text: "Topic A question",
        type: "TRUE_FALSE",
        points: 1,
        topicId: TOPIC_A,
        topicName: "Topic A",
        sourceKind: "ORIGINAL_PRACTICE",
        sourceVerified: true,
        options: [],
        correctText: null,
        correctBoolean: true,
      },
      {
        id: Q2,
        text: "Other topic question",
        type: "TRUE_FALSE",
        points: 1,
        topicId: "77777777-7777-4777-8777-777777777777",
        topicName: "Topic B",
        sourceKind: "ORIGINAL_PRACTICE",
        sourceVerified: true,
        options: [],
        correctText: null,
        correctBoolean: false,
      },
    ]);
    vi.spyOn(attemptRepo, "countAttemptsByPrefix").mockResolvedValue(0);
    const createSpy = vi.spyOn(attemptRepo, "createAttempt").mockResolvedValue({
      id: ATTEMPT_ID,
      deadlineAt: null,
    } as unknown as Awaited<ReturnType<typeof attemptRepo.createAttempt>>);
    vi.spyOn(attemptRepo, "createEvent").mockResolvedValue({} as never);

    const started = await attemptService.startAttempt(USER_ID, EXAM_ID, "PRACTICE", TOPIC_A);
    expect(started.attemptId).toBe(ATTEMPT_ID);
    expect(createSpy).toHaveBeenCalledWith(
      expect.objectContaining({
        questionSnapshot: expect.objectContaining({
          questions: [expect.objectContaining({ id: Q1 })],
        }),
      }),
    );

    await expect(
      attemptService.startAttempt(USER_ID, EXAM_ID, "PRACTICE", "88888888-8888-4888-8888-888888888888"),
    ).rejects.toMatchObject({ status: 400 });
  });
});
