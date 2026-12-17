import { createHash, randomBytes } from "node:crypto";
import { hashPassword } from "@/lib/auth/password";
import { assertVerificationEmailConfigured, sendVerificationEmail } from "@/lib/email/smtp";
import { errors } from "@/lib/validation/errors";
import { normalizeEmail } from "../domain/email";
import * as repository from "../repositories/account-repository";

function tokenHash(token: string) {
  return createHash("sha256").update(token).digest("hex");
}

function newToken() {
  return randomBytes(32).toString("base64url");
}

function devMode() {
  return process.env.APP_ENV === "development" && !process.env.SMTP_HOST;
}

function isUniqueConstraintError(error: unknown) {
  return (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    (error as { code?: unknown }).code === "P2002"
  );
}

function assertVerificationDeliveryAvailable() {
  if (!devMode()) assertVerificationEmailConfigured();
}

async function deliverVerification(email: string, name: string, token: string) {
  if (devMode()) return token;
  await sendVerificationEmail(email, name, token);
  return null;
}

function expiresInHours(hours: number) {
  return new Date(Date.now() + hours * 3_600_000);
}

export async function register(input: { email: string; name: string; password: string }) {
  assertVerificationDeliveryAvailable();
  const email = normalizeEmail(input.email);
  const name = input.name.trim();
  const existing = await repository.findUserByEmail(email);
  if (existing) throw errors.conflict("An account with this email already exists");
  const passwordHash = await hashPassword(input.password);
  const token = newToken();
  let user;
  try {
    user = await repository.createPendingUser({
      email,
      name,
      passwordHash,
      tokenHash: tokenHash(token),
      expiresAt: expiresInHours(24),
    });
  } catch (error) {
    // Two concurrent registrations for the same normalized email can both pass
    // the lookup above; the unique constraint resolves the race safely.
    if (isUniqueConstraintError(error)) {
      throw errors.conflict("An account with this email already exists");
    }
    throw error;
  }
  const devVerificationToken = await deliverVerification(user.email, name, token);
  return {
    userId: user.id,
    message: devVerificationToken
      ? "Account created. Verify your email before signing in."
      : "Account created. Check your email for a verification link before signing in.",
    devVerificationToken,
  };
}

export async function resendVerificationEmail(rawEmail: string) {
  assertVerificationDeliveryAvailable();
  const email = normalizeEmail(rawEmail);
  const user = await repository.findUserByEmail(email);
  if (!user || user.status !== "PENDING_VERIFICATION" || user.emailVerified || user.deletedAt) {
    return {
      accepted: true,
      message: "If the account needs verification, a new link will be sent.",
      devVerificationToken: null,
    };
  }

  const token = newToken();
  await repository.createEmailVerificationToken({
    userId: user.id,
    email: user.email,
    tokenHash: tokenHash(token),
    expiresAt: expiresInHours(24),
  });
  const devVerificationToken = await deliverVerification(user.email, user.name ?? "", token);
  return {
    accepted: true,
    message: "If the account needs verification, a new link will be sent.",
    devVerificationToken,
  };
}

export async function verifyEmail(rawToken: string) {
  const token = rawToken.trim();
  const record = await repository.findToken(tokenHash(token), "EMAIL_VERIFICATION");
  if (!record || !record.userId) throw errors.badRequest("Verification link is invalid or has expired");
  if (record.expires <= new Date()) throw errors.badRequest("Verification link has expired");
  const consumed = await repository.consumeToken({
    tokenId: record.id,
    userId: record.userId,
    kind: "EMAIL_VERIFICATION",
  });
  if (!consumed) throw errors.badRequest("Verification link is invalid or has expired");
  return { verified: true };
}

export async function requestPasswordReset(rawEmail: string) {
  const email = normalizeEmail(rawEmail);
  const user = await repository.findUserByEmail(email);
  if (!user || user.status !== "ACTIVE" || user.deletedAt) {
    return { accepted: true, message: "If the account exists, a reset link was created.", devResetToken: null };
  }
  const token = newToken();
  await repository.createPasswordResetToken({
    userId: user.id,
    email: user.email,
    tokenHash: tokenHash(token),
    expiresAt: expiresInHours(1),
  });
  return {
    accepted: true,
    message: "If the account exists, a reset link was created.",
    devResetToken: devMode() ? token : null,
  };
}

export async function confirmPasswordReset(rawToken: string, password: string) {
  const record = await repository.findToken(tokenHash(rawToken.trim()), "PASSWORD_RESET");
  if (!record || !record.userId) throw errors.badRequest("Reset link is invalid or has expired");
  if (record.expires <= new Date()) throw errors.badRequest("Reset link has expired");
  const passwordHash = await hashPassword(password);
  const consumed = await repository.consumeToken({
    tokenId: record.id,
    userId: record.userId,
    kind: "PASSWORD_RESET",
    passwordHash,
  });
  if (!consumed) throw errors.badRequest("Reset link is invalid or has expired");
  return { reset: true };
}
