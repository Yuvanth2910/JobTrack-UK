import { expect, type Page } from "@playwright/test";

import { getTestCredentials } from "./credentials";

export async function login(
  page: Page,
  account: "primary" | "secondary" = "primary",
): Promise<void> {
  const credentials = getTestCredentials(account);

  await page.goto("/login");

  await page
    .getByPlaceholder("you@example.com")
    .fill(credentials.email);

  await page
    .getByPlaceholder("Your password")
    .fill(credentials.password);

  await page
    .getByRole("button", {
      name: "Sign in",
      exact: true,
    })
    .click();

  await expect(page).toHaveURL(
    (url) => url.pathname === "/",
    { timeout: 20000 },
  );

  await expect(
    page.getByRole("heading", {
      name: /welcome back/i,
    }),
  ).toBeVisible();
}
