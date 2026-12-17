import type { TokenKind } from "@/generated/prisma/client";
import { prisma } from "@/lib/db/prisma";

export async function findUserByEmail(email: string) {
  return prisma.user.findUnique({ where: { email } });
}

export async function createPendingUser(input: {
  email: string;
  name: string;
  passwordHash: string;
  tokenHash: string;
  expiresAt: Date;
}) {
  return prisma.$transaction(async (tx) => {
    const user = await tx.user.create({
      data: {
        email: input.email,
        name: input.name,
        passwordHash: input.passwordHash,
        status: "PENDING_VERIFICATION",
      },
    });
    await tx.verificationToken.create({
      data: {
        identifier: input.email,
        tokenHash: input.tokenHash,
        kind: "EMAIL_VERIFICATION",
        userId: user.id,
        expires: input.expiresAt,
      },
    });
    return user;
  });
}

export async function createEmailVerificationToken(input: {
  userId: string;
  email: string;
  tokenHash: string;
  expiresAt: Date;
}) {
  return prisma.$transaction(async (tx) => {
    await tx.verificationToken.deleteMany({
      where: { userId: input.userId, kind: "EMAIL_VERIFICATION", consumedAt: null },
    });
    return tx.verificationToken.create({
      data: {
        identifier: input.email,
        tokenHash: input.tokenHash,
        kind: "EMAIL_VERIFICATION",
        userId: input.userId,
        expires: input.expiresAt,
      },
    });
  });
}

export async function createPasswordResetToken(input: {
  userId: string;
  email: string;
  tokenHash: string;
  expiresAt: Date;
}) {
  await prisma.verificationToken.deleteMany({
    where: { identifier: input.email, kind: "PASSWORD_RESET", consumedAt: null },
  });
  return prisma.verificationToken.create({
    data: {
      identifier: input.email,
      tokenHash: input.tokenHash,
      kind: "PASSWORD_RESET",
      userId: input.userId,
      expires: input.expiresAt,
    },
  });
}

export async function findToken(tokenHash: string, kind: TokenKind) {
  return prisma.verificationToken.findUnique({ where: { tokenHash } }).then((token) =>
    token && token.kind === kind && !token.consumedAt ? token : null,
  );
}

export async function consumeToken(input: {
  tokenId: string;
  userId: string;
  kind: TokenKind;
  passwordHash?: string;
}) {
  class TokenConsumeConflict extends Error {}

  try {
    return await prisma.$transaction(async (tx) => {
      const now = new Date();
      const token = await tx.verificationToken.updateMany({
        where: {
          id: input.tokenId,
          userId: input.userId,
          kind: input.kind,
          consumedAt: null,
          expires: { gt: now },
        },
        data: { consumedAt: now },
      });
      if (token.count !== 1) return false;

      const user = await tx.user.updateMany({
        where: {
          id: input.userId,
          ...(input.kind === "EMAIL_VERIFICATION"
            ? { status: "PENDING_VERIFICATION", emailVerified: null }
            : {}),
        },
        data:
          input.kind === "EMAIL_VERIFICATION"
            ? { status: "ACTIVE", emailVerified: now }
            : {
                ...(input.passwordHash ? { passwordHash: input.passwordHash } : {}),
                sessionInvalidatedAt: now,
                failedLoginCount: 0,
                lockedUntil: null,
              },
      });
      if (user.count !== 1) throw new TokenConsumeConflict();

      await tx.auditLog.create({
        data: {
          actorId: input.userId,
          action: input.kind === "PASSWORD_RESET" ? "PASSWORD_RESET" : "UPDATE",
          entityType: "USER",
          entityId: input.userId,
          description:
            input.kind === "PASSWORD_RESET" ? "Account password reset completed" : "Account email verified",
        },
      });
      return true;
    });
  } catch (error) {
    if (error instanceof TokenConsumeConflict) return false;
    throw error;
  }
}

export async function updatePassword(userId: string, passwordHash: string) {
  return prisma.user.update({ where: { id: userId }, data: { passwordHash } });
}
