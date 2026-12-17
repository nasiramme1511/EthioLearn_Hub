import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  createTransport: vi.fn(),
  sendMail: vi.fn(),
  close: vi.fn(),
}));

vi.mock("nodemailer", () => ({
  createTransport: mocks.createTransport,
}));

describe("SMTP verification email", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.stubEnv("SMTP_HOST", "smtp.example.test");
    vi.stubEnv("SMTP_PORT", "587");
    vi.stubEnv("SMTP_USER", "smtp-user");
    vi.stubEnv("SMTP_PASSWORD", "smtp-password");
    vi.stubEnv("EMAIL_FROM", "EthioLearn <no-reply@example.test>");
    vi.stubEnv("AUTH_URL", "https://learn.example.test");
    mocks.createTransport.mockReturnValue({
      sendMail: mocks.sendMail,
      close: mocks.close,
    });
    mocks.sendMail.mockResolvedValue({});
  });

  it("sends a verification link and escapes user-provided HTML", async () => {
    const { sendVerificationEmail } = await import("@/lib/email/smtp");

    await sendVerificationEmail("student@example.test", "<Student>", "opaque-token");

    expect(mocks.createTransport).toHaveBeenCalledWith({
      host: "smtp.example.test",
      port: 587,
      secure: false,
      auth: { user: "smtp-user", pass: "smtp-password" },
    });
    expect(mocks.sendMail).toHaveBeenCalledWith(expect.objectContaining({
      to: "student@example.test",
      subject: "Verify your EthioLearn Hub account",
      text: expect.stringContaining("https://learn.example.test/verify?token=opaque-token"),
      html: expect.stringContaining("Hello &lt;Student&gt;,"),
    }));
    expect(mocks.close).toHaveBeenCalledOnce();
  });

  it("fails explicitly when SMTP configuration is incomplete", async () => {
    vi.stubEnv("EMAIL_FROM", "");
    const { assertVerificationEmailConfigured, sendVerificationEmail } = await import("@/lib/email/smtp");

    expect(() => assertVerificationEmailConfigured()).toThrow(
      expect.objectContaining({ status: 503, code: "SERVICE_UNAVAILABLE" }),
    );
    await expect(sendVerificationEmail("student@example.test", null, "opaque-token"))
      .rejects.toMatchObject({ status: 503, code: "SERVICE_UNAVAILABLE" });
    expect(mocks.createTransport).not.toHaveBeenCalled();
  });
});
