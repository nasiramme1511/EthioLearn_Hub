import { expect, test } from "@playwright/test";

test.use({ storageState: "test-results/.auth/student.json" });

async function openDashboard(page: import("@playwright/test").Page) {
  await page.goto("/dashboard");
  await expect(page).toHaveURL(/\/dashboard$/);
}

test.describe("authenticated student experience", () => {
  test("mobile dashboard shows real progress, categories, search and bottom navigation", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await openDashboard(page);

    await expect(page.getByRole("heading", { name: "Welcome, Sample" })).toBeVisible();
    await expect(page.getByPlaceholder("Search exams...")).toBeVisible();
    await expect(page.getByRole("link", { name: /View Progress/i })).toBeVisible();

    for (const category of [
      "Ethiopian University Exit Exams",
      "Ethiopian University Entrance Exams",
      "Freshman Courses",
    ]) {
      await expect(page.getByRole("heading", { name: category })).toBeVisible();
    }

    const bottomNav = page.getByRole("navigation", { name: "Student mobile navigation" });
    await expect(bottomNav).toBeVisible();
    for (const [label, href] of [
      ["Home", "/dashboard"],
      ["Materials", "/materials"],
      ["Progress", "/results"],
      ["Premium", "/pricing"],
      ["Profile", "/profile"],
    ] as const) {
      await expect(bottomNav.getByRole("link", { name: label })).toHaveAttribute("href", href);
    }
    await expect(bottomNav.getByRole("link", { name: "Home" })).toHaveAttribute(
      "aria-current",
      "page",
    );

    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - window.innerWidth,
    );
    expect(overflow).toBeLessThanOrEqual(1);
  });

  test("dark theme defaults on student routes and toggles persist", async ({ page }) => {
    await openDashboard(page);
    const root = page.locator("html");
    await expect(root).toHaveAttribute("data-theme", "dark");

    await page.getByRole("button", { name: "Toggle light or dark theme" }).click();
    await expect(root).toHaveAttribute("data-theme", "light");

    await page.reload();
    await expect(root).toHaveAttribute("data-theme", "light");

    await page.getByRole("button", { name: "Toggle light or dark theme" }).click();
    await expect(root).toHaveAttribute("data-theme", "dark");
  });

  test("header notifications, profile menu and sign out work", async ({ page }) => {
    await openDashboard(page);

    await page.getByRole("button", { name: /^Notifications/ }).click();
    await expect(page.getByText(/You're all caught up|no unread/i).first()).toBeVisible();
    await page.keyboard.press("Escape");

    await page.getByRole("button", { name: "Open account menu" }).click();
    await expect(page.getByRole("menuitem", { name: "Profile" })).toBeVisible();
    await expect(page.getByRole("menuitem", { name: "Settings" })).toBeVisible();
    await page.getByRole("menuitem", { name: "Profile" }).click();
    await expect(page).toHaveURL(/\/profile$/);
    await expect(page.getByRole("heading", { name: "Sample Free Student" })).toBeVisible();

    await page.goto("/settings");
    await expect(page.getByRole("heading", { name: "Settings", exact: true })).toBeVisible();
    await page.getByRole("button", { name: "Sign out" }).click();
    await expect(page).toHaveURL(/\/$/);
  });

  test("category browse lists real subjects, filters, searches and opens a subject", async ({
    page,
  }) => {
    await openDashboard(page);

    await page.getByRole("link", { name: /Browse Ethiopian University Exit Exams/i }).click();
    await expect(page).toHaveURL(/\/dashboard\/browse\/EXIT$/);
    await expect(
      page.getByRole("heading", { level: 1, name: "Ethiopian University Exit Exams" }),
    ).toBeVisible();
    await expect(page.getByRole("button", { name: /All Subjects \(\d+\)/ })).toBeVisible();

    const subjectSearch = page.getByLabel("Search subjects");
    await subjectSearch.fill("Computer");
    await expect(page.getByRole("link", { name: /Open Computer Science/ })).toBeVisible();
    await expect(page.getByRole("link", { name: /Open Accounting/ })).toHaveCount(0);

    await subjectSearch.fill("does-not-exist");
    await expect(page.getByRole("heading", { name: "No subjects match your filters" })).toBeVisible();
    await page.getByRole("button", { name: "Clear search and filters" }).click();

    const withExams = page.getByRole("button", { name: /With Exams \(\d+\)/ });
    await withExams.click();
    await expect(withExams).toHaveAttribute("aria-pressed", "true");

    await page.getByRole("link", { name: /Open Computer Science/ }).click();
    await expect(page).toHaveURL(/\/departments\//);
    await expect(page.getByRole("heading", { name: "Computer Science" }).first()).toBeVisible();
  });

  test("freshman and entrance categories browse their own subjects", async ({ page }) => {
    await openDashboard(page);

    await page.goto("/dashboard/browse/FRESHMAN");
    await expect(
      page.getByRole("heading", { level: 1, name: "Freshman Courses" }),
    ).toBeVisible();
    await expect(page.getByRole("link", { name: /Open Freshman Mathematics/ })).toBeVisible();

    await page.goto("/dashboard/browse/ENTRANCE");
    await expect(
      page.getByRole("heading", { level: 1, name: "Ethiopian University Entrance Exams" }),
    ).toBeVisible();
    await page.getByRole("link", { name: /Open University Entrance Natural Sciences/ }).click();
    await expect(page).toHaveURL(/\/courses\//);
  });

  test("dashboard exam search returns real published exams and navigates to exam detail", async ({
    page,
  }) => {
    await openDashboard(page);

    const search = page.getByPlaceholder("Search exams...");
    await search.fill("CS401");
    const result = page
      .locator("#student-exam-search-results")
      .getByRole("link", { name: /CS401 — Sample Practice Exam/ });
    await expect(result).toBeVisible();
    await result.click();
    await expect(page).toHaveURL(/\/exams\//);
  });

  test("bottom navigation destinations resolve for an authenticated student", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await openDashboard(page);
    const nav = page.getByRole("navigation", { name: "Student mobile navigation" });

    await nav.getByRole("link", { name: "Progress" }).click();
    await expect(page).toHaveURL(/\/results$/);
    await expect(nav.getByRole("link", { name: "Progress" })).toHaveAttribute(
      "aria-current",
      "page",
    );

    await nav.getByRole("link", { name: "Profile" }).click();
    await expect(page).toHaveURL(/\/profile$/);

    await nav.getByRole("link", { name: "Materials" }).click();
    await expect(page).toHaveURL(/\/materials$/);
    await expect(page.getByRole("heading", { level: 1 }).first()).toBeVisible();

    await page.goto("/dashboard");
    await nav.getByRole("link", { name: "Premium" }).click();
    await expect(page).toHaveURL(/\/pricing$/);
    await expect(page.getByRole("heading", { name: "Simple freemium plans" })).toBeVisible();
  });

  test("student workspace routes render at desktop width", async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 900 });
    await openDashboard(page);
    await expect(page.getByRole("navigation", { name: "Student workspace navigation" })).toBeVisible();
    await expect(
      page.getByRole("navigation", { name: "Student mobile navigation" }),
    ).toBeHidden();
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - window.innerWidth,
    );
    expect(overflow).toBeLessThanOrEqual(1);
  });
});

test.describe("unauthenticated student routes", () => {
  test.use({ storageState: { cookies: [], origins: [] } });

  test("dashboard, browse, profile and settings redirect to sign in", async ({ page }) => {
    for (const path of ["/dashboard", "/dashboard/browse/EXIT", "/profile", "/settings"]) {
      await page.goto(path);
      await expect(page).toHaveURL(/\/login\?/);
      await expect(page.getByRole("heading", { name: "Sign in" })).toBeVisible();
    }
  });
});
