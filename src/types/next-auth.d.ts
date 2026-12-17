import type { DefaultSession } from "next-auth";

declare module "next-auth" {
  interface Session {
    user: { id: string } & DefaultSession["user"];
    invalidBefore: number;
  }
}

declare module "next-auth/jwt" {
  interface JWT {
    userId?: string;
    invalidBefore?: number;
  }
}
