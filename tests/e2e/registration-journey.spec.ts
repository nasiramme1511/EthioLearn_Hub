import { expect, test, type Page } from "@playwright/test";
import { hash, type Algorithm } from "@node-rs/argon2";
import {
  closeTestDb,
  countUsersByEmail,
  deleteUsersByEmails,
  getUserByEmail,
  insertDisposableUser,
  listTokensForUser,
} from "./helpers/test-db";

const PASSWORD = "JourneyPass123!";
const createdEmails: string[] = [];

function uniqueEmail(prefix: string) {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}@example.test`;
}

async function fillCredentials(page: Page, email: string, password: string) {
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password", { exact: true }).fill(password);
}

async function submitLogin(page: Page, email: string, password: string) {
  await page.goto("/login");
  await fillCredentials(page, email, password);
  await page.getByRole("button", { name: "Sign in" }).click();
}

test.describe("registration, verification and sign-in journey", () => {
  test.afterAll(async () => {
    await deleteUsersByEmails(createdEmails);
    await closeTestDb();
  });

  test("registration form validates required fields, email format, password policy, confirmation and visibility toggles", async ({
    page,
  }) => {
    let registerPosts = 0;
    page.on("request", (request) => {
      if (request.method() === "POST" && request.url().endsWith("/api/v1/auth/register")) {
        registerPosts += 1;
      }
    });

    await page.goto("/register");
    await expect(page.getByRole("heading", { level: 1, name: "Create your account" })).toBeVisible();
    await expect(page.getByLabel("Full name")).toBeVisible();
    await expect(page.getByLabel("Email")).toBeVisible();
    await expect(page.getByLabel("Password", { exact: true })).toBeVisible();
    await expect(page.getByLabel("Confirm password")).toBeVisible();

    // Empty submission
    await page.getByRole("button", { name: "Create account" }).click();
    await expect(page.locator("#register-name-error")).toBeVisible();
    await expect(page.locator("#register-email-error")).toHaveText("Enter a valid email address");
    await expect(page.locator("#register-confirm-password-error")).toHaveText(
      "Confirm your password",
    );

    // Invalid email, weak password and too-short name
    await page.getByLabel("Full name").fill("J");
    await page.getByLabel("Email").fill("not-an-email");
    await page.getByLabel("Password", { exact: true }).fill("short");
    await page.getByLabel("Confirm password").fill("short");
    await page.getByRole("button", { name: "Create account" }).click();
    await expect(page.locator("#register-name-error")).toHaveText(
      "Full name must be at least 2 characters",
    );
    await expect(page.locator("#register-email-error")).toHaveText("Enter a valid email address");
    await expect(page.locator("#register-password-error")).toHaveText(
      "Password must be at least 8 characters",
    );

    // Visibility toggles work independently for both password fields
    await page.getByLabel("Full name").fill("Validation Tester");
    await page.getByLabel("Email").fill(uniqueEmail("validation"));
    await page.getByLabel("Password", { exact: true }).fill(PASSWORD);
    await page.getByLabel("Confirm password").fill(PASSWORD);
    const passwordInput = page.locator("#register-password");
    const confirmInput = page.locator("#register-confirm-password");
    await expect(passwordInput).toHaveAttribute("type", "password");
    await expect(confirmInput).toHaveAttribute("type", "password");

    await page.getByRole("button", { name: "Show password" }).first().click();
    await expect(passwordInput).toHaveAttribute("type", "text");
    await expect(confirmInput).toHaveAttribute("type", "password");

    await page.getByRole("button", { name: "Show password" }).click();
    await expect(passwordInput).toHaveAttribute("type", "text");
    await expect(confirmInput).toHaveAttribute("type", "text");

    await page.getByRole("button", { name: "Hide password" }).first().click();
    await expect(passwordInput).toHaveAttribute("type", "password");
    await expect(confirmInput).toHaveAttribute("type", "text");
    await page.getByRole("button", { name: "Hide password" }).click();
    await expect(confirmInput).toHaveAttribute("type", "password");

    // Mismatched confirmation is rejected client-side without posting
    await page.getByLabel("Confirm password").fill("DifferentPass123!");
    await page.getByRole("button", { name: "Create account" }).click();
    await expect(page.locator("#register-confirm-password-error")).toHaveText(
      "Passwords do not match",
    );
    await expect(page).toHaveURL(/\/register$/);
    expect(registerPosts).toBe(0);
  });

  test("new account registers as pending, rejects premature login, verifies once, signs in to the dashboard and blocks duplicates", async ({
    page,
  }) => {
    const email = uniqueEmail("journey");
    const normalizedEmail = email.toLowerCase();
    createdEmails.push(normalizedEmail);

    await page.goto("/register");
    await page.getByLabel("Full name").fill("Journey Student");
    await page.getByLabel("Email").fill(email.toUpperCase());
    await page.getByLabel("Password", { exact: true }).fill(PASSWORD);
    await page.getByLabel("Confirm password").fill(PASSWORD);
    await page.getByRole("button", { name: "Create account" }).click();

    await expect(page.getByRole("heading", { level: 1, name: "Account created" })).toBeVisible({
      timeout: 15_000,
    });
    await expect(
      page.getByText("Account created. Verify your email before signing in."),
    ).toBeVisible();
    await expect(page.getByText("Email verification is required before signing in")).toBeVisible();

    const verifyLink = page.getByRole("link", { name: /Verify email address/ });
    const verifyHref = await verifyLink.getAttribute("href");
    expect(verifyHref).toMatch(/^\/verify\?token=/);
    const rawToken = new URL(verifyHref!, "http://127.0.0.1:3100").searchParams.get("token");
    expect(rawToken).toBeTruthy();

    const pendingRow = await getUserByEmail(normalizedEmail);
    expect(pendingRow).not.toBeNull();
    expect(pendingRow).toMatchObject({
      email: normalizedEmail,
      name: "Journey Student",
      status: "PENDING_VERIFICATION",
      emailVerified: null,
    });
    expect(pendingRow?.passwordHash).toMatch(/^\$argon2/);
    expect(pendingRow?.passwordHash).not.toContain(PASSWORD);
    const pendingTokens = await listTokensForUser(pendingRow!.id);
    expect(pendingTokens).toHaveLength(1);
    expect(pendingTokens[0]?.kind).toBe("EMAIL_VERIFICATION");
    expect(pendingTokens[0]?.consumedAt).toBeNull();
    expect(pendingTokens[0]?.tokenHash).toMatch(/^[a-f0-9]{64}$/);
    expect(pendingTokens[0]?.tokenHash).not.toBe(rawToken);

    // Duplicate email (with different casing) is rejected and does not create another row.
    await page.goto("/register");
    await page.getByLabel("Full name").fill("Duplicate Student");
    await page.getByLabel("Email").fill(email.toUpperCase());
    await page.getByLabel("Password", { exact: true }).fill("DuplicatePass123!");
    await page.getByLabel("Confirm password").fill("DuplicatePass123!");
    await page.getByRole("button", { name: "Create account" }).click();
    await expect(
      page.getByRole("alert").filter({ hasText: "An account with this email already exists" }).first(),
    ).toBeVisible({ timeout: 10_000 });
    await expect(page).toHaveURL(/\/register$/);
    expect(await countUsersByEmail(normalizedEmail)).toBe(1);

    // Premature sign-in is rejected and explains that verification is required.
    await submitLogin(page, normalizedEmail, PASSWORD);
    await expect(
      page.getByRole("alert").filter({ hasText: "Email not verified" }),
    ).toBeVisible();
    await expect(page).toHaveURL(/\/login$/);
    await expect(
      page.getByRole("link", { name: /Verify email or request a new link/ }),
    ).toBeVisible();

    // Verify via the development single-use link.
    await page.goto(verifyHref!);
    await expect(page.getByRole("heading", { level: 1, name: "Email verified" })).toBeVisible({
      timeout: 10_000,
    });
    const signInLink = page.getByRole("link", { name: "Sign in to your account" });
    await expect(signInLink).toHaveAttribute("href", "/login");
    await signInLink.click();
    await expect(page).toHaveURL(/\/login$/);
    await expect(page.getByRole("heading", { name: "Sign in" })).toBeVisible();

    const verifiedRow = await getUserByEmail(normalizedEmail);
    expect(verifiedRow?.status).toBe("ACTIVE");
    expect(verifiedRow?.emailVerified).toBeInstanceOf(Date);
    const consumedTokens = await listTokensForUser(pendingRow!.id);
    expect(consumedTokens[0]?.consumedAt).toBeInstanceOf(Date);

    // Reusing the consumed token is rejected.
    await page.goto(verifyHref!);
    await expect(
      page.getByRole("alert").filter({ hasText: /Verification link is invalid or has expired/ }),
    ).toBeVisible({ timeout: 10_000 });
    await expect(page.getByRole("heading", { level: 1, name: "Email verified" })).toHaveCount(0);

    // Wrong password is rejected generically.
    await page.goto("/login");
    await fillCredentials(page, normalizedEmail, "WrongPassword123!");
    await page.getByRole("button", { name: "Sign in" }).click();
    await expect(
      page.getByRole("alert").filter({ hasText: "Invalid email or password" }),
    ).toBeVisible();
    await expect(page).toHaveURL(/\/login$/);

    // Correct credentials land the new student on /dashboard.
    await page.getByLabel("Password", { exact: true }).fill(PASSWORD);
    await page.getByRole("button", { name: "Sign in" }).click();
    await expect(page).toHaveURL(/\/dashboard$/, { timeout: 15_000 });
    await expect(page.getByRole("heading", { level: 1, name: "Welcome, Journey" })).toBeVisible();
    await expect(page.locator("footer")).toHaveCount(0);
    await expect(page.getByRole("navigation", { name: "Main navigation" })).toHaveCount(0);
    await expect(page.getByRole("navigation", { name: "Student workspace navigation" })).toBeVisible();

    // Authenticated homepage redirects to /dashboard.
    await page.goto("/");
    await expect(page).toHaveURL(/\/dashboard$/);
  });

  test("verification page rejects malformed verification tokens", async ({ page }) => {
    await page.goto("/verify");
    await page.getByLabel("Verification token").fill("x".repeat(43));
    await page.getByRole("button", { name: "Verify email" }).click();
    await expect(
      page.getByRole("alert").filter({ hasText: /Verification link is invalid or has expired/ }),
    ).toBeVisible({ timeout: 10_000 });
  });

  test("suspended and deleted accounts are rejected without revealing arbitrary email existence", async ({
    page,
  }) => {
    const suspendedEmail = uniqueEmail("suspended");
    const deletedEmail = uniqueEmail("deleted");
    const unknownEmail = uniqueEmail("unknown");
    createdEmails.push(suspendedEmail, deletedEmail);

    const passwordHash = await hash(PASSWORD, {
      algorithm: 2 as Algorithm,
      memoryCost: 19456,
      timeCost: 2,
      parallelism: 1,
    });
    await insertDisposableUser({
      email: suspendedEmail,
      name: "Suspended Person",
      passwordHash,
      status: "SUSPENDED",
      emailVerified: new Date(),
    });
    await insertDisposableUser({
      email: deletedEmail,
      name: "Deleted Person",
      passwordHash,
      status: "DELETED",
      emailVerified: new Date(),
      deletedAt: new Date(),
    });

    await submitLogin(page, suspendedEmail, PASSWORD);
    await expect(page.getByRole("alert").filter({ hasText: "Account suspended" })).toBeVisible();
    await expect(page).toHaveURL(/\/login$/);

    await submitLogin(page, deletedEmail, PASSWORD);
    await expect(
      page.getByRole("alert").filter({ hasText: "Invalid email or password" }),
    ).toBeVisible();
    await expect(page).toHaveURL(/\/login$/);

    await submitLogin(page, unknownEmail, PASSWORD);
    await expect(
      page.getByRole("alert").filter({ hasText: "Invalid email or password" }),
    ).toBeVisible();
    await expect(page).toHaveURL(/\/login$/);
  });
});
