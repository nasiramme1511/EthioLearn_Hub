import { expect, test } from "@playwright/test";

test("home page is usable at mobile width", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const response = await page.goto("/");

  expect(response?.status()).toBe(200);
  await expect(page.getByRole("heading", { level: 1, name: /prepare for your university exit exam/i })).toBeVisible();
  await expect(page.getByText(/not official past examination papers/i)).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
});

test("pricing explains payment verification and keeps payments disabled", async ({ page }) => {
  await page.goto("/pricing");
  await expect(page.getByRole("heading", { name: "Simple freemium plans" })).toBeVisible();
  await expect(page.getByText(/payment processing is disabled unless/i)).toBeVisible();
});

test("unauthenticated dashboard access redirects to sign in", async ({ page }) => {
  await page.goto("/dashboard");
  await expect(page).toHaveURL(/\/login\?/);
  await expect(page.getByRole("heading", { name: "Sign in" })).toBeVisible();
});

test("seeded student credentials create a protected dashboard session", async ({ page }) => {
  await page.goto("/login");
  await page.getByLabel("Email").fill("student@ethiolearn.local");
  await page.getByLabel("Password", { exact: true }).fill(process.env.SEED_DEV_PASSWORD ?? "DevPass123!");
  await page.getByRole("button", { name: "Sign in" }).click();

  await expect(page).toHaveURL(/\/dashboard$/);
  await expect(page.getByRole("heading", { name: "Welcome, Sample" })).toBeVisible();
});

test("auth page renders dynamic scripts with the response nonce", async ({ page }) => {
  const response = await page.goto("/register");
  const csp = response?.headers()["content-security-policy"] ?? "";
  expect(csp).toMatch(/script-src[^;]*'nonce-[^']+'/);
  expect(await page.locator("script[nonce]").count()).toBeGreaterThan(0);
});

test("health endpoint reports database readiness without exposing configuration", async ({ request }) => {
  const response = await request.get("/api/v1/health");
  expect(response.status()).toBe(200);
  await expect(response.json()).resolves.toMatchObject({
    success: true,
    data: { status: "healthy", database: "available" },
  });
});
