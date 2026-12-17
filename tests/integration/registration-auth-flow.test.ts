import { afterAll, beforeAll, describe, expect, it } from "vitest";

const TEST_DATABASE_URL = process.env.TEST_DATABASE_URL;
const suite = TEST_DATABASE_URL ? describe : describe.skip;
const suffix = `reg-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;

suite("registration → verification → sign-in journey (live database)", () => {
  let prisma: import("@/generated/prisma/client").PrismaClient;
  let accountService: typeof import("@/modules/auth/services/account-service");
  let credentialService: typeof import("@/modules/auth/services/credentials-service");
  const createdUserIds: string[] = [];
  const email = `${suffix}-student@example.test`;
  const password = "JourneyPass123!";
  let devToken = "";

  beforeAll(async () => {
    process.env.DATABASE_URL = TEST_DATABASE_URL;
    process.env.APP_ENV = "development";
    process.env.SMTP_HOST = "";
    const [dbModule, accountModule, credentialsModule] = await Promise.all([
      import("@/lib/db/prisma"),
      import("@/modules/auth/services/account-service"),
      import("@/modules/auth/services/credentials-service"),
    ]);
    prisma = dbModule.prisma;
    accountService = accountModule;
    credentialService = credentialsModule;
  });

  afterAll(async () => {
    if (!prisma) return;
    if (createdUserIds.length > 0) {
      await prisma.auditLog.deleteMany({ where: { actorId: { in: createdUserIds } } });
      await prisma.user.deleteMany({ where: { id: { in: createdUserIds } } });
    }
    await prisma.$disconnect();
  });

  it("registers a normalized pending account and stores only hashed secrets", async () => {
    const result = await accountService.register({
      email: `  ${email.toUpperCase()} `,
      name: "  Journey Student  ",
      password,
    });
    createdUserIds.push(result.userId);
    expect(result.devVerificationToken).toEqual(expect.any(String));
    devToken = result.devVerificationToken!;

    const user = await prisma.user.findUnique({
      where: { id: result.userId },
      include: { tokens: true },
    });
    expect(user).toMatchObject({
      email,
      name: "Journey Student",
      status: "PENDING_VERIFICATION",
      emailVerified: null,
    });
    expect(user?.passwordHash).toBeTruthy();
    expect(user?.passwordHash).not.toContain(password);
    expect(user?.tokens).toHaveLength(1);
    expect(user?.tokens[0]).toMatchObject({ identifier: email, kind: "EMAIL_VERIFICATION" });
    expect(user?.tokens[0]?.tokenHash).toMatch(/^[a-f0-9]{64}$/);
    expect(user?.tokens[0]?.tokenHash).not.toBe(devToken);
  });

  it("rejects duplicate registration after normalizing email", async () => {
    await expect(
      accountService.register({
        email: ` ${email.toUpperCase()} `,
        name: "Duplicate Student",
        password,
      }),
    ).rejects.toMatchObject({ status: 409, code: "CONFLICT" });

    expect(await prisma.user.count({ where: { email } })).toBe(1);
  });

  it("blocks pending accounts from signing in and reports the safe reason only with the right password", async () => {
    const request = () => new Request("http://localhost/api/auth/callback/credentials");
    await expect(
      credentialService.authenticateCredentialsDetailed(email, "WrongPassword123!", request()),
    ).resolves.toEqual({ ok: false, reason: "invalid_credentials" });
    await expect(
      credentialService.authenticateCredentialsDetailed(email, password, request()),
    ).resolves.toEqual({ ok: false, reason: "email_not_verified" });
  });

  it("rejects invalid and expired verification tokens", async () => {
    await expect(accountService.verifyEmail("x".repeat(43))).rejects.toMatchObject({ status: 400 });

    const token = await prisma.verificationToken.findFirst({ where: { identifier: email } });
    expect(token).toBeTruthy();
    await prisma.verificationToken.update({
      where: { id: token!.id },
      data: { expires: new Date(Date.now() - 60_000) },
    });
    await expect(accountService.verifyEmail(devToken)).rejects.toMatchObject({
      status: 400,
      message: "Verification link has expired",
    });
    await prisma.verificationToken.update({
      where: { id: token!.id },
      data: { expires: new Date(Date.now() + 60 * 60 * 1000) },
    });
  });

  it("verifies once, activates the account and rejects token reuse", async () => {
    await expect(accountService.verifyEmail(devToken)).resolves.toEqual({ verified: true });
    const verified = await prisma.user.findUnique({ where: { id: createdUserIds[0] } });
    expect(verified?.status).toBe("ACTIVE");
    expect(verified?.emailVerified).toBeInstanceOf(Date);

    await expect(accountService.verifyEmail(devToken)).rejects.toMatchObject({
      status: 400,
      message: "Verification link is invalid or has expired",
    });
  });

  it("allows the verified student to sign in with the normalized email", async () => {
    const request = () => new Request("http://localhost/api/auth/callback/credentials");
    await expect(
      credentialService.authenticateCredentialsDetailed(email, "WrongPassword123!", request()),
    ).resolves.toEqual({ ok: false, reason: "invalid_credentials" });

    const result = await credentialService.authenticateCredentialsDetailed(
      ` ${email.toUpperCase()} `,
      password,
      request(),
    );
    expect(result).toMatchObject({
      ok: true,
      user: { email, name: "Journey Student" },
    });
  });

  it("rejects suspended and deleted accounts even with the correct password", async () => {
    const userId = createdUserIds[0]!;
    const request = () => new Request("http://localhost/api/auth/callback/credentials");

    await prisma.user.update({ where: { id: userId }, data: { status: "SUSPENDED" } });
    await expect(
      credentialService.authenticateCredentialsDetailed(email, password, request()),
    ).resolves.toEqual({ ok: false, reason: "account_suspended" });
    await expect(
      credentialService.authenticateCredentialsDetailed(email, "WrongPassword123!", request()),
    ).resolves.toEqual({ ok: false, reason: "invalid_credentials" });

    await prisma.user.update({
      where: { id: userId },
      data: { status: "DELETED", deletedAt: new Date() },
    });
    await expect(
      credentialService.authenticateCredentialsDetailed(email, password, request()),
    ).resolves.toEqual({ ok: false, reason: "invalid_credentials" });
  });
});
