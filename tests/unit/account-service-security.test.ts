import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  findUserByEmail: vi.fn(),
  createPendingUser: vi.fn(),
  findToken: vi.fn(),
  consumeToken: vi.fn(),
  createEmailVerificationToken: vi.fn(),
  hashPassword: vi.fn(),
  assertVerificationEmailConfigured: vi.fn(),
  sendVerificationEmail: vi.fn(),
}));

vi.mock("@/modules/auth/repositories/account-repository", () => ({
  findUserByEmail: mocks.findUserByEmail,
  createPendingUser: mocks.createPendingUser,
  findToken: mocks.findToken,
  consumeToken: mocks.consumeToken,
  createEmailVerificationToken: mocks.createEmailVerificationToken,
}));
vi.mock("@/lib/auth/password", () => ({ hashPassword: mocks.hashPassword }));
vi.mock("@/lib/email/smtp", () => ({
  assertVerificationEmailConfigured: mocks.assertVerificationEmailConfigured,
  sendVerificationEmail: mocks.sendVerificationEmail,
}));

describe("account token security", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.stubEnv("SMTP_HOST", "");
    vi.stubEnv("APP_ENV", "development");
    mocks.hashPassword.mockResolvedValue("argon-hash");
    mocks.findUserByEmail.mockResolvedValue(null);
    mocks.createPendingUser.mockResolvedValue({
      id: "user-1",
      email: "new@example.test",
      name: "New user",
    });
    mocks.createEmailVerificationToken.mockResolvedValue({});
  });
  afterEach(() => vi.unstubAllEnvs());

  it("stores a password hash and returns a development-only verification token", async () => {
    const { register } = await import("@/modules/auth/services/account-service");
    const result = await register({
      email: "new@example.test",
      name: "New user",
      password: "example-password",
    });

    expect(mocks.hashPassword).toHaveBeenCalledWith("example-password");
    expect(mocks.createPendingUser).toHaveBeenCalledWith(expect.objectContaining({
      email: "new@example.test",
      passwordHash: "argon-hash",
      tokenHash: expect.stringMatching(/^[a-f0-9]{64}$/),
      expiresAt: expect.any(Date),
    }));
    expect(result.devVerificationToken).toEqual(expect.any(String));
    expect(mocks.sendVerificationEmail).not.toHaveBeenCalled();
  });

  it("sends a verification email outside development without exposing the token", async () => {
    vi.stubEnv("SMTP_HOST", "smtp.example.test");
    mocks.sendVerificationEmail.mockResolvedValue(undefined);
    vi.stubEnv("APP_ENV", "staging");
    const { register } = await import("@/modules/auth/services/account-service");
    const result = await register({
      email: "new@example.test",
      name: "New user",
      password: "example-password",
    });

    expect(mocks.assertVerificationEmailConfigured).toHaveBeenCalledOnce();
    expect(mocks.sendVerificationEmail).toHaveBeenCalledWith(
      "new@example.test",
      "New user",
      expect.any(String),
    );
    expect(result.devVerificationToken).toBeNull();
  });

  it("does not create non-development accounts when email delivery is unavailable", async () => {
    vi.stubEnv("APP_ENV", "staging");
    mocks.assertVerificationEmailConfigured.mockImplementation(() => {
      throw Object.assign(new Error("Email verification is not configured"), {
        status: 503,
        code: "SERVICE_UNAVAILABLE",
      });
    });
    const { register } = await import("@/modules/auth/services/account-service");

    await expect(register({
      email: "new@example.test",
      name: "New user",
      password: "example-password",
    })).rejects.toMatchObject({ status: 503, code: "SERVICE_UNAVAILABLE" });
    expect(mocks.hashPassword).not.toHaveBeenCalled();
    expect(mocks.createPendingUser).not.toHaveBeenCalled();
  });

  it("verifies an account only after the repository consumes its token", async () => {
    mocks.findToken.mockResolvedValue({
      id: "token-1",
      userId: "user-1",
      expires: new Date(Date.now() + 60_000),
    });
    mocks.consumeToken.mockResolvedValue(true);
    const { verifyEmail } = await import("@/modules/auth/services/account-service");

    await expect(verifyEmail("raw-token")).resolves.toEqual({ verified: true });
    expect(mocks.consumeToken).toHaveBeenCalledWith({
      tokenId: "token-1",
      userId: "user-1",
      kind: "EMAIL_VERIFICATION",
    });
  });

  it("rejects a token that was already consumed by a concurrent request", async () => {
    mocks.findToken.mockResolvedValue({
      id: "token-1",
      userId: "user-1",
      expires: new Date(Date.now() + 60_000),
    });
    mocks.consumeToken.mockResolvedValue(false);
    const { verifyEmail } = await import("@/modules/auth/services/account-service");
    await expect(verifyEmail("raw-token")).rejects.toMatchObject({ status: 400 });
  });

  it("normalizes mixed-case email before checking and creating the account", async () => {
    const { register } = await import("@/modules/auth/services/account-service");
    await register({
      email: "  Mixed.Case@Example.Test ",
      name: "  Mixed Case  ",
      password: "example-password",
    });

    expect(mocks.findUserByEmail).toHaveBeenCalledWith("mixed.case@example.test");
    expect(mocks.createPendingUser).toHaveBeenCalledWith(expect.objectContaining({
      email: "mixed.case@example.test",
      name: "Mixed Case",
    }));
  });

  it("rejects duplicate registration safely without hashing or creating another user", async () => {
    mocks.findUserByEmail.mockResolvedValue({
      id: "existing-1",
      email: "new@example.test",
      status: "ACTIVE",
    });
    const { register } = await import("@/modules/auth/services/account-service");

    await expect(register({
      email: "NEW@example.test",
      name: "New user",
      password: "example-password",
    })).rejects.toMatchObject({ status: 409, code: "CONFLICT" });
    expect(mocks.hashPassword).not.toHaveBeenCalled();
    expect(mocks.createPendingUser).not.toHaveBeenCalled();
  });

  it("translates a concurrent unique-constraint registration race into a conflict", async () => {
    mocks.findUserByEmail.mockResolvedValue(null);
    mocks.createPendingUser.mockRejectedValue({ code: "P2002" });
    const { register } = await import("@/modules/auth/services/account-service");

    await expect(register({
      email: "race@example.test",
      name: "Race user",
      password: "example-password",
    })).rejects.toMatchObject({ status: 409, code: "CONFLICT" });
  });

  it("rejects an expired verification token without consuming it", async () => {
    mocks.findToken.mockResolvedValue({
      id: "token-expired",
      userId: "user-1",
      expires: new Date(Date.now() - 1_000),
    });
    const { verifyEmail } = await import("@/modules/auth/services/account-service");

    await expect(verifyEmail("raw-token")).rejects.toMatchObject({
      status: 400,
      message: "Verification link has expired",
    });
    expect(mocks.consumeToken).not.toHaveBeenCalled();
  });

  it("rejects a consumed or unknown verification token", async () => {
    mocks.findToken.mockResolvedValue(null);
    const { verifyEmail } = await import("@/modules/auth/services/account-service");

    await expect(verifyEmail("raw-token")).rejects.toMatchObject({ status: 400 });
    expect(mocks.consumeToken).not.toHaveBeenCalled();
  });

  it("resends a fresh development token for an existing pending account", async () => {
    mocks.findUserByEmail.mockResolvedValue({
      id: "user-1",
      email: "new@example.test",
      name: "New user",
      status: "PENDING_VERIFICATION",
      emailVerified: null,
      deletedAt: null,
    });
    const { resendVerificationEmail } = await import("@/modules/auth/services/account-service");

    const result = await resendVerificationEmail("new@example.test");

    expect(mocks.createEmailVerificationToken).toHaveBeenCalledWith(expect.objectContaining({
      userId: "user-1",
      email: "new@example.test",
      tokenHash: expect.stringMatching(/^[a-f0-9]{64}$/),
      expiresAt: expect.any(Date),
    }));
    expect(result.accepted).toBe(true);
    expect(result.devVerificationToken).toEqual(expect.any(String));
  });

  it("does not issue a verification token for active accounts", async () => {
    mocks.findUserByEmail.mockResolvedValue({
      id: "user-1",
      email: "new@example.test",
      name: "New user",
      status: "ACTIVE",
      emailVerified: new Date(),
      deletedAt: null,
    });
    const { resendVerificationEmail } = await import("@/modules/auth/services/account-service");

    const result = await resendVerificationEmail("new@example.test");

    expect(result.accepted).toBe(true);
    expect(result.devVerificationToken).toBeNull();
    expect(mocks.createEmailVerificationToken).not.toHaveBeenCalled();
  });
});
