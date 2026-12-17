import "dotenv/config";
import { randomUUID } from "node:crypto";
import { Pool } from "pg";

export interface TestUserRow {
  id: string;
  email: string;
  name: string | null;
  passwordHash: string | null;
  status: string;
  emailVerified: Date | null;
  deletedAt: Date | null;
}

export interface TestTokenRow {
  tokenHash: string;
  kind: string;
  consumedAt: Date | null;
}

let pool: Pool | null = null;

function db() {
  if (!process.env.DATABASE_URL) {
    throw new Error("DATABASE_URL is required for E2E database assertions and cleanup");
  }
  pool ??= new Pool({ connectionString: process.env.DATABASE_URL, max: 2 });
  return pool;
}

export async function getUserByEmail(email: string): Promise<TestUserRow | null> {
  const { rows } = await db().query<TestUserRow>(
    `SELECT id, email, name, "passwordHash", status::text AS status, "emailVerified", "deletedAt"
       FROM "User"
      WHERE email = $1`,
    [email],
  );
  return rows[0] ?? null;
}

export async function countUsersByEmail(email: string): Promise<number> {
  const { rows } = await db().query<{ count: string }>(
    `SELECT count(*)::text AS count FROM "User" WHERE email = $1`,
    [email],
  );
  return Number(rows[0]?.count ?? "0");
}

export async function listTokensForUser(userId: string): Promise<TestTokenRow[]> {
  const { rows } = await db().query<TestTokenRow>(
    `SELECT "tokenHash", kind::text AS kind, "consumedAt"
       FROM "VerificationToken"
      WHERE "userId" = $1
      ORDER BY "createdAt" ASC`,
    [userId],
  );
  return rows;
}

export async function insertDisposableUser(input: {
  email: string;
  name: string;
  passwordHash: string;
  status: "ACTIVE" | "PENDING_VERIFICATION" | "SUSPENDED" | "DELETED";
  emailVerified?: Date | null;
  deletedAt?: Date | null;
}): Promise<string> {
  const id = randomUUID();
  await db().query(
    `INSERT INTO "User"
       (id, email, name, "passwordHash", status, "emailVerified", "deletedAt", "updatedAt")
     VALUES ($1, $2, $3, $4, $5::"UserStatus", $6, $7, NOW())`,
    [
      id,
      input.email,
      input.name,
      input.passwordHash,
      input.status,
      input.emailVerified ?? null,
      input.deletedAt ?? null,
    ],
  );
  return id;
}

/**
 * Removes only the disposable E2E accounts created by the caller, along with
 * their test audit rows. Tokens, profiles, and other user-owned rows cascade
 * from the User row.
 */
export async function deleteUsersByEmails(emails: string[]): Promise<void> {
  if (emails.length === 0) return;
  const { rows } = await db().query<{ id: string }>(
    `SELECT id FROM "User" WHERE email = ANY($1::text[])`,
    [emails],
  );
  const ids = rows.map((row) => row.id);
  if (ids.length === 0) return;
  await db().query(`DELETE FROM "AuditLog" WHERE "actorId" = ANY($1::uuid[])`, [ids]);
  await db().query(`DELETE FROM "User" WHERE id = ANY($1::uuid[])`, [ids]);
}

export async function closeTestDb(): Promise<void> {
  if (pool) {
    await pool.end();
    pool = null;
  }
}
