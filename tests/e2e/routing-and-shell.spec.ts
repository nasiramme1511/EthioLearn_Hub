import { expect, test, type Page } from "@playwright/test";

const STUDENT_STATE = "test-results/.auth/student.json";
const ADMIN_STATE = "test-results/.auth/admin.json";
const LOGGED_OUT_STATE = { cookies: [], origins: [] };

const VIEWPORTS = [
  { name: "mobile", width: 390, height: 844 },
  { name: "desktop", width: 1280, height: 900 },
] as const;

async function expectStudentShell(page: Page, viewportWidth: number) {
  await expect(page.getByRole("navigation", { name: "Main navigation" })).toHaveCount(0);
  await expect(page.locator("footer")).toHaveCount(0);
  await expect(page.getByText(/Original platform and sample content/)).toHaveCount(0);
  await expect(
    page
      .getByRole("banner")
      .getByRole("button", { name: "Toggle light or dark theme" }),
  ).toBeVisible();

  const mobileNav = page.getByRole("navigation", { name: "Student mobile navigation" });
  const sidebar = page.getByRole("navigation", { name: "Student workspace navigation" });
  if (viewportWidth < 768) {
    await expect(mobileNav).toBeVisible();
    await expect(sidebar).toBeHidden();
  } else {
    await expect(sidebar).toBeVisible();
    await expect(mobileNav).toBeHidden();
  }
}

async function expectActiveNav(page: Page, viewportWidth: number, label: string) {
  if (viewportWidth < 768) {
    await expect(
      page.getByRole("navigation", { name: "Student mobile navigation" }).getByRole("link", { name: label }),
    ).toHaveAttribute("aria-current", "page");
  } else {
    await expect(
      page.getByRole("navigation", { name: "Student workspace navigation" }).getByRole("link", { name: label }),
    ).toHaveAttribute("aria-current", "page");
  }
}

test.describe("logged-out public and protected routing", () => {
  test.use({ storageState: LOGGED_OUT_STATE });

  test("public homepage renders marketing chrome and protected routes redirect to sign in on mobile and desktop", async ({
    page,
  }) => {
    for (const viewport of VIEWPORTS) {
      await page.setViewportSize({ width: viewport.width, height: viewport.height });

      await page.goto("/");
      await expect(page).toHaveURL(/\/$/);
      await expect(
        page.getByRole("heading", { level: 1, name: /prepare for your university exit exam/i }),
      ).toBeVisible();
      await expect(page.getByRole("navigation", { name: "Main navigation" })).toBeVisible();
      await expect(page.locator("footer")).toContainText("Original platform and sample content");
      await expect(page.getByRole("navigation", { name: "Student mobile navigation" })).toHaveCount(0);

      if (viewport.width < 768) {
        const overflow = await page.evaluate(
          () => document.documentElement.scrollWidth - window.innerWidth,
        );
        expect(overflow).toBeLessThanOrEqual(1);
      }

      for (const path of ["/dashboard", "/materials", "/results", "/profile", "/settings"]) {
        await page.goto(path);
        await expect(page).toHaveURL(/\/login\?/);
        await expect(page.getByRole("heading", { name: "Sign in" })).toBeVisible();
        await expect(page.getByRole("navigation", { name: "Main navigation" })).toHaveCount(0);
      }

      await page.goto("/admin");
      await expect(page).toHaveURL(/\/login\?callbackUrl=%2Fadmin/);
      await expect(page.getByRole("heading", { name: "Sign in" })).toBeVisible();
    }
  });
});

for (const viewport of VIEWPORTS) {
  test.describe(`authenticated student workspace (${viewport.name})`, () => {
    test.use({ storageState: STUDENT_STATE });

    test("authenticated homepage redirects to dashboard and student routes use the student shell", async ({
      page,
    }) => {
      await page.setViewportSize({ width: viewport.width, height: viewport.height });

      await page.goto("/");
      await expect(page).toHaveURL(/\/dashboard$/);
      await expect(page.getByRole("heading", { level: 1, name: "Welcome, Sample" })).toBeVisible();
      await expectStudentShell(page, viewport.width);

      const routes = [
        { path: "/dashboard", heading: "Welcome, Sample", navLabel: "Home" },
        { path: "/materials", heading: "Study materials & PDF library", navLabel: "Materials" },
        { path: "/results", heading: "Your examination results", navLabel: "Progress" },
        { path: "/profile", heading: "Sample Free Student", navLabel: "Profile" },
        { path: "/settings", heading: "Settings", navLabel: "Profile" },
      ];

      for (const route of routes) {
        await page.goto(route.path);
        await expect(page).toHaveURL(new RegExp(`${route.path}$`));
        await expect(
          page.getByRole("heading", { level: 1, name: route.heading }),
        ).toBeVisible();
        await expectStudentShell(page, viewport.width);
        await expectActiveNav(page, viewport.width, route.navLabel);
        await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
      }
    });
  });
}

test.describe("authenticated bottom navigation", () => {
  test.use({ storageState: STUDENT_STATE });

  test("mobile bottom navigation exposes correct destinations and active states", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/dashboard");

    const nav = page.getByRole("navigation", { name: "Student mobile navigation" });
    await expect(nav).toBeVisible();
    for (const [label, href] of [
      ["Home", "/dashboard"],
      ["Materials", "/materials"],
      ["Progress", "/results"],
      ["Premium", "/pricing"],
      ["Profile", "/profile"],
    ] as const) {
      await expect(nav.getByRole("link", { name: label })).toHaveAttribute("href", href);
    }
    await expect(nav.getByRole("link", { name: "Home" })).toHaveAttribute("aria-current", "page");

    await nav.getByRole("link", { name: "Materials" }).click();
    await expect(page).toHaveURL(/\/materials$/);
    await expect(nav.getByRole("link", { name: "Materials" })).toHaveAttribute(
      "aria-current",
      "page",
    );
    await expect(
      page.getByRole("heading", { level: 1, name: "Study materials & PDF library" }),
    ).toBeVisible();
    await expectStudentShell(page, 390);

    await nav.getByRole("link", { name: "Progress" }).click();
    await expect(page).toHaveURL(/\/results$/);
    await expect(nav.getByRole("link", { name: "Progress" })).toHaveAttribute(
      "aria-current",
      "page",
    );
    await expect(
      page.getByRole("heading", { level: 1, name: "Your examination results" }),
    ).toBeVisible();
    await expectStudentShell(page, 390);

    await nav.getByRole("link", { name: "Profile" }).click();
    await expect(page).toHaveURL(/\/profile$/);
    await expect(nav.getByRole("link", { name: "Profile" })).toHaveAttribute(
      "aria-current",
      "page",
    );
    await expectStudentShell(page, 390);

    await nav.getByRole("link", { name: "Premium" }).click();
    await expect(page).toHaveURL(/\/pricing$/);
    await expect(page.getByRole("heading", { name: "Simple freemium plans" })).toBeVisible();
  });
});

test.describe("student sign out", () => {
  test.use({ storageState: STUDENT_STATE });

  test("signing out ends the session and returns to the public homepage", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/settings");
    await expect(page.getByRole("heading", { level: 1, name: "Settings" })).toBeVisible();

    await page.getByRole("button", { name: "Sign out" }).click();
    await expect(page).toHaveURL(/\/$/);
    expect(page.url()).toBe("http://127.0.0.1:3100/");
    await expect(
      page.getByRole("heading", { level: 1, name: /prepare for your university exit exam/i }),
    ).toBeVisible();
    await expect(page.locator("footer")).toContainText("Original platform and sample content");

    await page.goto("/dashboard");
    await expect(page).toHaveURL(/\/login\?/);
    await expect(page.getByRole("heading", { name: "Sign in" })).toBeVisible();
  });
});

test.describe("admin routing remains unchanged", () => {
  test.describe("student attempting admin", () => {
    test.use({ storageState: STUDENT_STATE });

    test("redirects a student from /admin to /dashboard", async ({ page }) => {
      await page.goto("/admin");
      await expect(page).toHaveURL(/\/dashboard$/);
      await expect(page.getByRole("heading", { level: 1, name: "Welcome, Sample" })).toBeVisible();
      await expect(page.getByRole("navigation", { name: "Administration navigation" })).toHaveCount(0);
    });
  });

  test.describe("platform administrator", () => {
    test.use({ storageState: ADMIN_STATE });

    test("keeps authenticated / redirect and the role-based /admin workspace", async ({ page }) => {
      await page.goto("/");
      await expect(page).toHaveURL(/\/dashboard$/);
      await expect(
        page.getByRole("heading", { level: 1, name: "Welcome, Platform" }),
      ).toBeVisible();

      await page.goto("/admin");
      await expect(page).toHaveURL(/\/admin$/);
      await expect(
        page.getByRole("heading", { name: "Super Administrator Workspace" }),
      ).toBeVisible();
      await expect(page.getByRole("navigation", { name: "Administration navigation" })).toBeVisible();
      await expect(page.getByRole("navigation", { name: "Student workspace navigation" })).toHaveCount(0);
      await expect(page.getByRole("navigation", { name: "Main navigation" })).toHaveCount(0);
      await expect(page.locator("footer")).toHaveCount(0);
    });
  });
});
