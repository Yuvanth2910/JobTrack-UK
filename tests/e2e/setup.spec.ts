import { test, expect } from "@playwright/test";

test.describe("Playwright configuration", () => {
  test("launches the Chromium browser", async ({ page }) => {
    await page.goto("about:blank");

    expect(page.isClosed()).toBe(false);
  });

  test("loads the login page successfully", async ({ page }) => {
    const response = await page.goto("/login");

    expect(response?.ok()).toBe(true);

    await expect(page).toHaveURL(/\/login\/?$/);
  });

  test("loads the registration page successfully", async ({ page }) => {
    const response = await page.goto("/register");

    expect(response?.ok()).toBe(true);

    await expect(page).toHaveURL(/\/register\/?$/);
  });
});

test.describe("Protected routes", () => {
  const protectedRoutes = [
    "/",
    "/applications",
    "/applications/new",
    "/settings",
  ];

  for (const route of protectedRoutes) {
    test(`redirects unauthenticated users from ${route}`, async ({
      page,
    }) => {
      await page.goto(route);

      await expect(page).toHaveURL(/\/login\/?$/);
    });
  }
});
