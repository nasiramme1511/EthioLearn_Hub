import { describe, expect, it } from "vitest";
import { hashPassword, verifyPassword } from "@/lib/auth/password";

describe("password hashing", () => {
  it("verifies correct Argon2id passwords and rejects incorrect ones", async () => {
    const encoded = await hashPassword("test-password-123");

    expect(encoded).not.toContain("test-password-123");
    await expect(verifyPassword(encoded, "test-password-123")).resolves.toBe(true);
    await expect(verifyPassword(encoded, "incorrect-password")).resolves.toBe(false);
  });
});
