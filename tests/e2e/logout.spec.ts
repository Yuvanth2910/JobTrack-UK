import { test, expect, type Page } from "@playwright/test";

import { login } from "./helpers/auth";

test.use({
  trace: "off",
  screenshot: "off",
  video: "off",
});

function accountButton(page: Page) {
  return page.getByRole("button", {
    name: /^Account options for /,
  });
}

async function logout(page: Page): Promise<void> {
  await accountButton(page).click();

  await page
    .getByRole("button", {
      name: "Log out",
      exact: true,
    })
    .click();

  await expect(page).toHaveURL(
    (url) => url.pathname === "/login",
    { timeout: 20000 },
  );

  await expect(
    page.getByRole("button", {
      name: "Sign in",
      exact: true,
    }),
  ).toBeVisible();
}

test.describe("Logout and session termination", () => {
  test("opens the account dropdown", async ({ page }) => {
    await login(page);

    const button = accountButton(page);

    await expect(button).toHaveAttribute(
      "aria-expanded",
      "false",
    );

    await button.click();

    await expect(button).toHaveAttribute(
      "aria-expanded",
      "true",
    );

    const dropdown = page.locator("#account-dropdown");

    await expect(dropdown).toBeVisible();

    await expect(
      dropdown.getByRole("link", {
        name: "My profile",
        exact: true,
      }),
    ).toBeVisible();

    await expect(
      dropdown.getByRole("link", {
        name: "Account settings",
        exact: true,
      }),
    ).toBeVisible();

    await expect(
      dropdown.getByRole("button", {
        name: "Log out",
        exact: true,
      }),
    ).toBeVisible();
  });

  test("closes the account dropdown using Escape", async ({
    page,
  }) => {
    await login(page);

    const button = accountButton(page);

    await button.click();

    await expect(
      page.locator("#account-dropdown"),
    ).toBeVisible();

    await page.keyboard.press("Escape");

    await expect(
      page.locator("#account-dropdown"),
    ).toBeHidden();

    await expect(button).toHaveAttribute(
      "aria-expanded",
      "false",
    );

    await expect(button).toBeFocused();
  });

  test("successfully logs out and redirects to login", async ({
    page,
  }) => {
    await login(page);
    await logout(page);

    await expect(accountButton(page)).toHaveCount(0);
  });

  test("prevents dashboard access after logout", async ({
    page,
  }) => {
    await login(page);
    await logout(page);

    await page.goto("/");

    await expect(page).toHaveURL(/\/login\/?$/);
  });

  test("prevents applications access after logout", async ({
    page,
  }) => {
    await login(page);
    await logout(page);

    await page.goto("/applications");

    await expect(page).toHaveURL(/\/login\/?$/);
  });

  test("prevents settings access after logout", async ({
    page,
  }) => {
    await login(page);
    await logout(page);

    await page.goto("/settings");

    await expect(page).toHaveURL(/\/login\/?$/);
  });

  test("remains logged out after refreshing", async ({
    page,
  }) => {
    await login(page);
    await logout(page);

    await page.reload();

    await expect(page).toHaveURL(/\/login\/?$/);

    await page.goto("/applications/new");

    await expect(page).toHaveURL(/\/login\/?$/);
  });

  test("allows the user to sign in again after logout", async ({
    page,
  }) => {
    await login(page);
    await logout(page);
    await login(page);

    await expect(page).toHaveURL(
      (url) => url.pathname === "/",
    );

    await expect(accountButton(page)).toBeVisible();
  });
});
