import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  findUnique: vi.fn(),
  update: vi.fn(),
  auditCreate: vi.fn(),
  hashPassword: vi.fn(),
  verifyPassword: vi.fn(),
  rateLimit: vi.fn(),
}));

vi.mock("@/lib/db/prisma", () => ({
  prisma: {
    user: { findUnique: mocks.findUnique, update: mocks.update },
    auditLog: { create: mocks.auditCreate },
    $transaction: (callback: (tx: unknown) => unknown) =>
      callback({ user: { update: mocks.update }, auditLog: { create: mocks.auditCreate } }),
  },
}));
vi.mock("@/lib/auth/password", () => ({
  hashPassword: mocks.hashPassword,
  verifyPassword: mocks.verifyPassword,
}));
vi.mock("@/lib/cache/rate-limit", () => ({
  clientKey: vi.fn().mockResolvedValue("ip:127.0.0.1"),
  rateLimit: mocks.rateLimit,
}));

function activeCredentialUser(overrides: Record<string, unknown> = {}) {
  return {
    id: "user-1",
    email: "student@example.test",
    name: "Student",
    image: null,
    passwordHash: "argon-hash",
    emailVerified: new Date("2026-01-01T00:00:00.000Z"),
    status: "ACTIVE",
    deletedAt: null,
    lockedUntil: null,
    sessionInvalidatedAt: null,
    ...overrides,
  };
}

describe("credential authentication protections", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.rateLimit.mockResolvedValue({ allowed: true, remaining: 5, resetAt: Date.now() + 60_000 });
    mocks.hashPassword.mockResolvedValue("dummy-hash");
    mocks.verifyPassword.mockResolvedValue(false);
    mocks.update.mockResolvedValue({ failedLoginCount: 10 });
    mocks.auditCreate.mockResolvedValue({});
  });

  afterEach(() => vi.unstubAllEnvs());

  it("rate-limits by IP and hashed email before querying credentials", async () => {
    mocks.rateLimit.mockResolvedValueOnce({ allowed: false }).mockResolvedValueOnce({ allowed: true });
    const { authenticateCredentials } = await import("@/modules/auth/services/credentials-service");
    const result = await authenticateCredentials("student@example.test", "wrong-password", new Request("http://localhost"));
    expect(result).toBeNull();
    expect(mocks.findUnique).not.toHaveBeenCalled();
  });

  it("performs password-hash work for unknown users", async () => {
    mocks.findUnique.mockResolvedValue(null);
    const { authenticateCredentials } = await import("@/modules/auth/services/credentials-service");
    const result = await authenticateCredentials("unknown@example.test", "wrong-password", new Request("http://localhost"));
    expect(result).toBeNull();
    expect(mocks.hashPassword).toHaveBeenCalledWith("wrong-password");
    expect(mocks.auditCreate).toHaveBeenCalledWith({
      data: expect.objectContaining({
        actorId: null,
        action: "PERMISSION_DENIED",
        entityType: "AUTHENTICATION",
      }),
    });
  });

  it("records failures and returns no credentials for a wrong password", async () => {
    mocks.findUnique.mockResolvedValue(activeCredentialUser());
    const { authenticateCredentials } = await import("@/modules/auth/services/credentials-service");
    const result = await authenticateCredentials("student@example.test", "wrong-password", new Request("http://localhost"));
    expect(result).toBeNull();
    expect(mocks.update).toHaveBeenCalledWith({
      where: { id: "user-1" },
      data: { failedLoginCount: { increment: 1 } },
    });
    expect(mocks.update).toHaveBeenNthCalledWith(2, {
      where: { id: "user-1" },
      data: { lockedUntil: expect.any(Date) },
    });
    expect(mocks.auditCreate).toHaveBeenCalledWith({
      data: expect.objectContaining({
        actorId: "user-1",
        action: "PERMISSION_DENIED",
        metadata: { method: "credentials", outcome: "failure", locked: true },
      }),
    });
  });

  it("does not accept locked users even when their password matches", async () => {
    mocks.findUnique.mockResolvedValue(activeCredentialUser({
      lockedUntil: new Date(Date.now() + 60_000),
    }));
    mocks.verifyPassword.mockResolvedValue(true);
    const { authenticateCredentials } = await import("@/modules/auth/services/credentials-service");
    const result = await authenticateCredentials("student@example.test", "correct-password", new Request("http://localhost"));
    expect(result).toBeNull();
    expect(mocks.update).not.toHaveBeenCalled();
    expect(mocks.auditCreate).toHaveBeenCalledWith({
      data: expect.objectContaining({ action: "PERMISSION_DENIED", metadata: { method: "credentials", outcome: "failure", locked: true } }),
    });
  });

  it("rejects a newly registered pending account before email verification", async () => {
    mocks.findUnique.mockResolvedValue(activeCredentialUser({
      status: "PENDING_VERIFICATION",
      emailVerified: null,
    }));
    mocks.verifyPassword.mockResolvedValue(true);
    const { authenticateCredentials } = await import("@/modules/auth/services/credentials-service");
    const result = await authenticateCredentials(
      "student@example.test",
      "correct-password",
      new Request("http://localhost"),
    );
    expect(result).toBeNull();
    expect(mocks.update).not.toHaveBeenCalled();
  });

  it("enforces email verification in production", async () => {
    vi.stubEnv("APP_ENV", "production");
    mocks.findUnique.mockResolvedValue(activeCredentialUser({ emailVerified: null }));
    mocks.verifyPassword.mockResolvedValue(true);
    const { authenticateCredentials } = await import("@/modules/auth/services/credentials-service");
    const result = await authenticateCredentials(
      "student@example.test",
      "correct-password",
      new Request("http://localhost"),
    );
    expect(result).toBeNull();
    expect(mocks.update).not.toHaveBeenCalled();
    expect(mocks.auditCreate).toHaveBeenCalledWith({
      data: expect.objectContaining({ action: "PERMISSION_DENIED" }),
    });
  });

  it("rejects suspended accounts even when their password matches", async () => {
    mocks.findUnique.mockResolvedValue(activeCredentialUser({ status: "SUSPENDED" }));
    mocks.verifyPassword.mockResolvedValue(true);
    const { authenticateCredentials } = await import("@/modules/auth/services/credentials-service");
    const result = await authenticateCredentials(
      "student@example.test",
      "correct-password",
      new Request("http://localhost"),
    );
    expect(result).toBeNull();
    expect(mocks.update).not.toHaveBeenCalled();
  });

  it("rejects deleted accounts even when their password matches", async () => {
    mocks.findUnique.mockResolvedValue(activeCredentialUser({
      status: "DELETED",
      deletedAt: new Date(),
    }));
    mocks.verifyPassword.mockResolvedValue(true);
    const { authenticateCredentials } = await import("@/modules/auth/services/credentials-service");
    const result = await authenticateCredentials(
      "student@example.test",
      "correct-password",
      new Request("http://localhost"),
    );
    expect(result).toBeNull();
    expect(mocks.update).not.toHaveBeenCalled();
  });

  it("records successful sign-in atomically with resetting lockout state", async () => {
    mocks.findUnique.mockResolvedValue(activeCredentialUser());
    mocks.verifyPassword.mockResolvedValue(true);
    const { authenticateCredentials } = await import("@/modules/auth/services/credentials-service");
    const result = await authenticateCredentials(
      "student@example.test",
      "correct-password",
      new Request("http://localhost", { headers: { "user-agent": "test-agent" } }),
    );
    expect(result?.id).toBe("user-1");
    expect(mocks.auditCreate).toHaveBeenCalledWith({
      data: expect.objectContaining({
        actorId: "user-1",
        action: "LOGIN",
        userAgent: "test-agent",
      }),
    });
  });

  it("reports email_not_verified only after the correct password matched", async () => {
    mocks.findUnique.mockResolvedValue(activeCredentialUser({
      status: "PENDING_VERIFICATION",
      emailVerified: null,
    }));
    const { authenticateCredentialsDetailed } = await import("@/modules/auth/services/credentials-service");

    mocks.verifyPassword.mockResolvedValueOnce(true);
    await expect(
      authenticateCredentialsDetailed("Student@Example.Test", "correct-password", new Request("http://localhost")),
    ).resolves.toEqual({ ok: false, reason: "email_not_verified" });
    expect(mocks.findUnique).toHaveBeenCalledWith({ where: { email: "student@example.test" } });

    mocks.verifyPassword.mockResolvedValueOnce(false);
    await expect(
      authenticateCredentialsDetailed("student@example.test", "wrong-password", new Request("http://localhost")),
    ).resolves.toEqual({ ok: false, reason: "invalid_credentials" });
  });

  it("reports account_suspended only after the correct password matched", async () => {
    mocks.findUnique.mockResolvedValue(activeCredentialUser({ status: "SUSPENDED" }));
    const { authenticateCredentialsDetailed } = await import("@/modules/auth/services/credentials-service");

    mocks.verifyPassword.mockResolvedValueOnce(true);
    await expect(
      authenticateCredentialsDetailed("student@example.test", "correct-password", new Request("http://localhost")),
    ).resolves.toEqual({ ok: false, reason: "account_suspended" });

    mocks.verifyPassword.mockResolvedValueOnce(false);
    await expect(
      authenticateCredentialsDetailed("student@example.test", "wrong-password", new Request("http://localhost")),
    ).resolves.toEqual({ ok: false, reason: "invalid_credentials" });
  });

  it("uses generic invalid_credentials for deleted accounts", async () => {
    mocks.findUnique.mockResolvedValue(activeCredentialUser({
      status: "DELETED",
      deletedAt: new Date(),
    }));
    mocks.verifyPassword.mockResolvedValue(true);
    const { authenticateCredentialsDetailed } = await import("@/modules/auth/services/credentials-service");
    await expect(
      authenticateCredentialsDetailed("student@example.test", "correct-password", new Request("http://localhost")),
    ).resolves.toEqual({ ok: false, reason: "invalid_credentials" });
  });

  it("reports account_locked for a locked account with a matching password", async () => {
    mocks.findUnique.mockResolvedValue(activeCredentialUser({
      lockedUntil: new Date(Date.now() + 60_000),
    }));
    mocks.verifyPassword.mockResolvedValueOnce(true);
    const { authenticateCredentialsDetailed } = await import("@/modules/auth/services/credentials-service");
    await expect(
      authenticateCredentialsDetailed("student@example.test", "correct-password", new Request("http://localhost")),
    ).resolves.toEqual({ ok: false, reason: "account_locked" });

    mocks.verifyPassword.mockResolvedValueOnce(false);
    await expect(
      authenticateCredentialsDetailed("student@example.test", "wrong-password", new Request("http://localhost")),
    ).resolves.toEqual({ ok: false, reason: "invalid_credentials" });
  });

  it("reports rate_limited before querying credentials", async () => {
    mocks.rateLimit.mockResolvedValueOnce({ allowed: false }).mockResolvedValueOnce({ allowed: true });
    const { authenticateCredentialsDetailed } = await import("@/modules/auth/services/credentials-service");
    await expect(
      authenticateCredentialsDetailed("student@example.test", "password", new Request("http://localhost")),
    ).resolves.toEqual({ ok: false, reason: "rate_limited" });
    expect(mocks.findUnique).not.toHaveBeenCalled();
  });

  it("returns the user object with session invalidation timestamp on success", async () => {
    mocks.findUnique.mockResolvedValue(activeCredentialUser({
      sessionInvalidatedAt: new Date(1234),
    }));
    mocks.verifyPassword.mockResolvedValue(true);
    const { authenticateCredentialsDetailed } = await import("@/modules/auth/services/credentials-service");
    await expect(
      authenticateCredentialsDetailed("student@example.test", "correct-password", new Request("http://localhost")),
    ).resolves.toEqual({
      ok: true,
      user: {
        id: "user-1",
        email: "student@example.test",
        name: "Student",
        image: null,
        sessionInvalidatedAt: 1234,
      },
    });
  });
});
