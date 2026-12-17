import { PrismaAdapter } from "@auth/prisma-adapter";
import NextAuth, { CredentialsSignin } from "next-auth";
import Credentials from "next-auth/providers/credentials";
import Google from "next-auth/providers/google";
import { prisma } from "@/lib/db/prisma";
import { loginSchema } from "@/modules/auth/schemas/account-schemas";
import { authenticateCredentialsDetailed } from "@/modules/auth/services/credentials-service";

const googleEnabled = Boolean(process.env.AUTH_GOOGLE_ID && process.env.AUTH_GOOGLE_SECRET);

/**
 * Custom CredentialsSignin codes are carried in Auth.js's `code` query
 * parameter. The server only emits status-specific codes after the supplied
 * password matched, so they cannot be used to enumerate accounts.
 */
class EmailNotVerifiedError extends CredentialsSignin {
  code = "email_not_verified";
}
class AccountSuspendedError extends CredentialsSignin {
  code = "account_suspended";
}
class AccountLockedError extends CredentialsSignin {
  code = "account_locked";
}
class RateLimitedError extends CredentialsSignin {
  code = "rate_limited";
}

export const { handlers, auth, signIn, signOut } = NextAuth({
  adapter: PrismaAdapter(prisma as Parameters<typeof PrismaAdapter>[0]),
  trustHost: process.env.AUTH_TRUST_HOST === "true",
  session: { strategy: "jwt", maxAge: 60 * 60 * 24 * 7 },
  pages: { signIn: "/login" },
  providers: [
    Credentials({
      name: "Email and password",
      credentials: { email: { label: "Email", type: "email" }, password: { label: "Password", type: "password" } },
      async authorize(raw, request) {
        const parsed = loginSchema.safeParse(raw);
        if (!parsed.success) return null;
        const result = await authenticateCredentialsDetailed(
          parsed.data.email,
          parsed.data.password,
          request,
        );
        if (result.ok) return result.user;
        if (result.reason === "email_not_verified") throw new EmailNotVerifiedError();
        if (result.reason === "account_suspended") throw new AccountSuspendedError();
        if (result.reason === "account_locked") throw new AccountLockedError();
        if (result.reason === "rate_limited") throw new RateLimitedError();
        return null;
      },
    }),
    ...(googleEnabled
      ? [Google({ clientId: process.env.AUTH_GOOGLE_ID!, clientSecret: process.env.AUTH_GOOGLE_SECRET! })]
      : []),
  ],
  callbacks: {
    jwt({ token, user }) {
      if (user) {
        token.userId = user.id;
        token.invalidBefore = (user as { sessionInvalidatedAt?: number }).sessionInvalidatedAt ?? 0;
      }
      return token;
    },
    session({ session, token }) {
      if (session.user) {
        session.user.id = token.userId as string;
        session.invalidBefore = (token.invalidBefore as number) ?? 0;
      }
      return session;
    },
  },
});
