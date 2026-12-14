import { test, expect } from "@playwright/test";
import { randomUUID } from "node:crypto";

import { login } from "./helpers/auth";
import { getTestCredentials } from "./helpers/credentials";

test.use({
  trace: "off",
  screenshot: "off",
  video: "off",
});

test.describe("Authentication", () => {
  test("test accounts are different", () => {
    const primary = getTestCredentials("primary");
    const secondary = getTestCredentials("secondary");

    expect(
      primary.email.trim().toLowerCase() !==
        secondary.email.trim().toLowerCase(),
    ).toBe(true);
  });

  test("signs in with valid credentials", async ({ page }) => {
    await login(page);
  });

  test("rejects invalid credentials", async ({ page }) => {
    const { email } = getTestCredentials();

    await page.goto("/login");

    await page
      .getByPlaceholder("you@example.com")
      .fill(email);

    await page
      .getByPlaceholder("Your password")
      .fill(`Invalid-${randomUUID()}`);

    await page
      .getByRole("button", {
        name: "Sign in",
        exact: true,
      })
      .click();

    const loginError = page
      .locator("form")
      .getByRole("alert");

    await expect(loginError).toBeVisible();

    await expect(loginError).toHaveText(
      "Invalid login credentials",
    );

    await expect(page).toHaveURL(/\/login\/?$/);
  });

  test("preserves the session after refreshing", async ({
    page,
  }) => {
    await login(page);

    await page.reload();

    await expect(page).toHaveURL(/\/$/);

    await expect(
      page.getByRole("heading", {
        name: /welcome back/i,
      }),
    ).toBeVisible();
  });

  test("allows authenticated access to applications", async ({
    page,
  }) => {
    await login(page);

    await page.goto("/applications");

    await expect(page).toHaveURL(/\/applications\/?$/);

    await expect(
      page.getByRole("heading", {
        name: "My applications",
        exact: true,
      }),
    ).toBeVisible();
  });

  test("allows authenticated access to settings", async ({
    page,
  }) => {
    await login(page);

    await page.goto("/settings");

    await expect(page).toHaveURL(/\/settings\/?$/);

    await expect(
      page.getByRole("heading", {
        name: "Settings",
        exact: true,
      }),
    ).toBeVisible();
  });

  test("allows the secondary account to sign in", async ({
    page,
  }) => {
    await login(page, "secondary");
  });
});
