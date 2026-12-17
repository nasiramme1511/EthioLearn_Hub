import { createHash } from "node:crypto";
import { hashPassword, verifyPassword } from "@/lib/auth/password";
import { clientKey, rateLimit } from "@/lib/cache/rate-limit";
import { prisma } from "@/lib/db/prisma";
import type { Prisma } from "@/generated/prisma/client";
import { normalizeEmail } from "../domain/email";

const FAILED_LOGIN_LIMIT = 10;
const LOGIN_LOCK_MS = 15 * 60 * 1000;

export type CredentialRejectionReason =
  | "invalid_credentials"
  | "email_not_verified"
  | "account_suspended"
  | "account_locked"
  | "rate_limited";

export interface AuthenticatedCredentialUser {
  id: string;
  email: string;
  name: string | null;
  image: string | null;
  sessionInvalidatedAt: number;
}

export type CredentialAuthResult =
  | { ok: true; user: AuthenticatedCredentialUser }
  | { ok: false; reason: CredentialRejectionReason };

function emailKey(email: string) {
  return createHash("sha256").update(email).digest("hex");
}

async function recordLoginAudit(
  tx: Prisma.TransactionClient | typeof prisma,
  request: Request,
  userId: string | null,
  success: boolean,
  locked = false,
) {
  await tx.auditLog.create({
    data: {
      actorId: userId,
      action: success ? "LOGIN" : "PERMISSION_DENIED",
      entityType: "AUTHENTICATION",
      entityId: userId,
      description: success ? "Credential sign-in succeeded" : "Credential sign-in rejected",
      metadata: { method: "credentials", outcome: success ? "success" : "failure", locked },
      ipAddress: request.headers.get("x-forwarded-for")?.split(",").at(-1)?.trim().slice(0, 128) ?? null,
      userAgent: request.headers.get("user-agent")?.slice(0, 512) ?? null,
    },
  });
}

/**
 * Authenticates credentials and reports a specific rejection reason only when
 * it is safe to do so. Status-specific reasons (unverified, suspended, locked)
 * are returned only after the supplied password matched, so an arbitrary email
 * cannot be probed for account existence or state. Wrong passwords and unknown
 * accounts always share the generic `invalid_credentials` reason.
 */
export async function authenticateCredentialsDetailed(
  email: string,
  password: string,
  request: Request,
): Promise<CredentialAuthResult> {
  const normalizedEmail = normalizeEmail(email);
  const [ipLimit, emailLimit] = await Promise.all([
    rateLimit(`login:ip:${await clientKey(request)}`, 30, 900),
    rateLimit(`login:email:${emailKey(normalizedEmail)}`, 10, 900),
  ]);
  if (!ipLimit.allowed || !emailLimit.allowed) {
    return { ok: false, reason: "rate_limited" };
  }

  const user = await prisma.user.findUnique({ where: { email: normalizedEmail } });
  const passwordMatches = user?.passwordHash
    ? await verifyPassword(user.passwordHash, password)
    : (await hashPassword(password), false);

  if (!user) {
    await recordLoginAudit(prisma, request, null, false);
    return { ok: false, reason: "invalid_credentials" };
  }
  if (user.status === "SUSPENDED") {
    await recordLoginAudit(prisma, request, user.id, false);
    return { ok: false, reason: passwordMatches ? "account_suspended" : "invalid_credentials" };
  }
  if (user.status === "DELETED" || user.deletedAt) {
    await recordLoginAudit(prisma, request, user.id, false);
    return { ok: false, reason: "invalid_credentials" };
  }
  if (user.status !== "ACTIVE" || !user.emailVerified) {
    await recordLoginAudit(prisma, request, user.id, false);
    return { ok: false, reason: passwordMatches ? "email_not_verified" : "invalid_credentials" };
  }
  if (user.lockedUntil && user.lockedUntil > new Date()) {
    await recordLoginAudit(prisma, request, user.id, false, true);
    return { ok: false, reason: passwordMatches ? "account_locked" : "invalid_credentials" };
  }

  if (!passwordMatches) {
    await prisma.$transaction(async (tx) => {
      let locked = false;
      if (user.passwordHash) {
        const updated = await tx.user.update({
          where: { id: user.id },
          data: { failedLoginCount: { increment: 1 } },
        });
        locked = updated.failedLoginCount >= FAILED_LOGIN_LIMIT;
        if (locked) {
          await tx.user.update({
            where: { id: user.id },
            data: { lockedUntil: new Date(Date.now() + LOGIN_LOCK_MS) },
          });
        }
      }
      await recordLoginAudit(tx, request, user.id, false, locked);
    });
    return { ok: false, reason: "invalid_credentials" };
  }

  await prisma.$transaction(async (tx) => {
    await tx.user.update({
      where: { id: user.id },
      data: { lastLoginAt: new Date(), failedLoginCount: 0, lockedUntil: null },
    });
    await recordLoginAudit(tx, request, user.id, true);
  });
  return {
    ok: true,
    user: {
      id: user.id,
      email: user.email,
      name: user.name,
      image: user.image,
      sessionInvalidatedAt: user.sessionInvalidatedAt?.getTime() ?? 0,
    },
  };
}

export async function authenticateCredentials(email: string, password: string, request: Request) {
  const result = await authenticateCredentialsDetailed(email, password, request);
  return result.ok ? result.user : null;
}
