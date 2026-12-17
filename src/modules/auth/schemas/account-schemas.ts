import { z } from "zod";

/**
 * Email input is trimmed and lowercased before validation so every account is
 * stored and looked up with the same canonical form.
 */
export const normalizedEmailSchema = z
  .string()
  .trim()
  .toLowerCase()
  .pipe(z.email({ error: "Enter a valid email address" }));

/** Existing password policy: 8–200 characters, enforced on client and server. */
export const passwordSchema = z
  .string()
  .min(8, "Password must be at least 8 characters")
  .max(200, "Password must be 200 characters or fewer");

export const loginSchema = z.object({
  email: normalizedEmailSchema,
  password: z.string().min(1, "Enter your password").max(200, "Password is too long"),
});

export const registerSchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(2, "Full name must be at least 2 characters")
      .max(80, "Full name must be 80 characters or fewer"),
    email: normalizedEmailSchema,
    password: passwordSchema,
    confirmPassword: z.string().min(1, "Confirm your password"),
  })
  .refine((data) => data.password === data.confirmPassword, {
    path: ["confirmPassword"],
    message: "Passwords do not match",
  });

export const verifySchema = z.object({
  token: z.string().trim().min(20, "Verification token is invalid").max(200, "Verification token is invalid"),
});

export const resendVerificationSchema = z.object({
  email: normalizedEmailSchema,
});

export const resetRequestSchema = z.object({
  email: normalizedEmailSchema,
});

export const resetConfirmSchema = z.object({
  token: z.string().trim().min(20).max(200),
  password: passwordSchema,
});
