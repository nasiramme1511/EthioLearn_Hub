import { describe, expect, it } from "vitest";
import {
  loginSchema,
  registerSchema,
  verifySchema,
} from "@/modules/auth/schemas/account-schemas";

describe("registration and login validation schemas", () => {
  const validRegistration = {
    name: "  New Student  ",
    email: "  New.Student@Example.COM  ",
    password: "StrongPass123!",
    confirmPassword: "StrongPass123!",
  };

  it("normalizes name and email for new registrations", () => {
    const parsed = registerSchema.parse(validRegistration);
    expect(parsed.name).toBe("New Student");
    expect(parsed.email).toBe("new.student@example.com");
    expect(parsed.password).toBe("StrongPass123!");
  });

  it("rejects mismatched password confirmation on the confirmPassword field", () => {
    const result = registerSchema.safeParse({
      ...validRegistration,
      confirmPassword: "DifferentPass123!",
    });
    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.error.issues).toContainEqual(
        expect.objectContaining({
          path: ["confirmPassword"],
          message: "Passwords do not match",
        }),
      );
    }
  });

  it("rejects an invalid email address", () => {
    const result = registerSchema.safeParse({ ...validRegistration, email: "not-an-email" });
    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.error.issues).toContainEqual(
        expect.objectContaining({ path: ["email"], message: "Enter a valid email address" }),
      );
    }
  });

  it("enforces the existing 8–200 character password policy", () => {
    const tooShort = registerSchema.safeParse({
      ...validRegistration,
      password: "short",
      confirmPassword: "short",
    });
    expect(tooShort.success).toBe(false);
    if (!tooShort.success) {
      expect(tooShort.error.issues).toContainEqual(
        expect.objectContaining({
          path: ["password"],
          message: "Password must be at least 8 characters",
        }),
      );
    }

    const tooLong = "a".repeat(201);
    expect(
      registerSchema.safeParse({
        ...validRegistration,
        password: tooLong,
        confirmPassword: tooLong,
      }).success,
    ).toBe(false);
  });

  it("requires all registration fields including confirmPassword", () => {
    for (const field of ["name", "email", "password", "confirmPassword"] as const) {
      const result = registerSchema.safeParse({ ...validRegistration, [field]: "" });
      expect(result.success).toBe(false);
      if (!result.success) {
        expect(result.error.issues.some((issue) => issue.path[0] === field)).toBe(true);
      }
    }
  });

  it("normalizes the login email and rejects an empty password", () => {
    expect(
      loginSchema.parse({ email: " Student@Example.COM ", password: "anything" }),
    ).toEqual({ email: "student@example.com", password: "anything" });

    const empty = loginSchema.safeParse({ email: "student@example.com", password: "" });
    expect(empty.success).toBe(false);
    if (!empty.success) {
      expect(empty.error.issues[0]?.path).toEqual(["password"]);
    }
  });

  it("rejects malformed verification tokens before any lookup", () => {
    expect(verifySchema.safeParse({ token: "too-short" }).success).toBe(false);
    expect(verifySchema.safeParse({ token: "x".repeat(43) }).success).toBe(true);
  });
});
