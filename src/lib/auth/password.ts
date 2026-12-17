import { hash, verify, type Algorithm } from "@node-rs/argon2";

// 2 is Argon2id. The package exports Algorithm as an ambient const enum, which
// cannot be referenced at runtime under isolatedModules/ESM.
const ARGON2ID = 2 as Algorithm;

const options = {
  algorithm: ARGON2ID,
  memoryCost: 19456,
  timeCost: 2,
  parallelism: 1,
} as const;

export async function hashPassword(password: string) {
  return hash(password, options);
}

export async function verifyPassword(encoded: string | null, password: string) {
  if (!encoded) return false;
  try {
    return await verify(encoded, password, options);
  } catch {
    return false;
  }
}
