import { test, expect, type Page } from "@playwright/test";
import { randomUUID } from "node:crypto";

import { login } from "./helpers/auth";
import { getTestCredentials } from "./helpers/credentials";

test.use({
  trace: "off",
  screenshot: "off",
  video: "off",
});

function profileSection(page: Page) {
  return page.locator("#profile");
}

function securitySection(page: Page) {
  return page.locator("#security");
}

async function openSettings(page: Page) {
  await page.goto("/settings");

  await expect(
    page.getByRole("heading", {
      name: "Settings",
      exact: true,
    }),
  ).toBeVisible();

  await expect(
    profileSection(page).getByLabel("Full name", {
      exact: true,
    }),
  ).toBeVisible();
}

async function saveName(page: Page, name: string) {
  const section = profileSection(page);

  await section.getByLabel("Full name", {
    exact: true,
  }).fill(name);

  await section.getByRole("button", {
    name: "Save changes",
    exact: true,
  }).click();

  await expect(
    section.getByText("Profile updated successfully!", {
      exact: true,
    }),
  ).toBeVisible({ timeout: 15000 });
}

async function withTemporaryName(
  page: Page,
  verify: (name: string) => Promise<void>,
) {
  const originalName = await profileSection(page)
    .getByLabel("Full name", { exact: true })
    .inputValue();

  if (originalName.trim().length < 2) {
    throw new Error(
      "The secondary test account requires a valid original name.",
    );
  }

  const temporaryName =
    `E2ETest ${randomUUID().slice(0, 8)}`;

  try {
    await saveName(page, temporaryName);
    await verify(temporaryName);
  } finally {
    await openSettings(page);

    const currentName = await profileSection(page)
      .getByLabel("Full name", { exact: true })
      .inputValue();

    if (currentName !== originalName) {
      await saveName(page, originalName);
    }

    await page.reload();

    await expect(
      profileSection(page).getByLabel("Full name", {
        exact: true,
      }),
    ).toHaveValue(originalName);
  }
}

async function fillPasswords(
  page: Page,
  current: string,
  next: string,
  confirmation: string,
) {
  await page.locator("#currentPassword").fill(current);
  await page.locator("#newPassword").fill(next);
  await page.locator("#confirmPassword").fill(confirmation);
}

async function submitPassword(page: Page) {
  await securitySection(page).getByRole("button", {
    name: "Update password",
    exact: true,
  }).click();
}

test.describe("Profile and password management", () => {
  test.describe.configure({
    retries: 0,
    timeout: 60000,
  });

  test.beforeEach(async ({ page }) => {
    await login(page, "secondary");
    await openSettings(page);
  });

  test("loads the settings page successfully", async ({ page }) => {
    for (const heading of [
      "Personal information",
      "Account security",
      "Appearance",
    ]) {
      await expect(
        page.getByRole("heading", {
          name: heading,
          exact: true,
        }),
      ).toBeVisible();
    }
  });

  test("displays authenticated user information", async ({ page }) => {
    const credentials = getTestCredentials("secondary");

    const email = profileSection(page).getByLabel(
      "Email address",
      { exact: true },
    );

    const actualEmail = await email.inputValue();

    expect(
      actualEmail.toLowerCase() ===
        credentials.email.toLowerCase(),
    ).toBe(true);

    const name = await profileSection(page)
      .getByLabel("Full name", { exact: true })
      .inputValue();

    expect(name.trim().length).toBeGreaterThan(0);
  });

  test("keeps the email address read-only", async ({ page }) => {
    const email = profileSection(page).getByLabel(
      "Email address",
      { exact: true },
    );

    await expect(email).toHaveAttribute("readonly", "");
    await expect(email).not.toBeEditable();
  });

  test("rejects invalid profile names", async ({ page }) => {
    const section = profileSection(page);

    const name = section.getByLabel("Full name", {
      exact: true,
    });

    await name.fill("   ");

    await section.getByRole("button", {
      name: "Save changes",
      exact: true,
    }).click();

    await expect(
      section.getByText(
        "Full name must contain at least 2 characters.",
        { exact: true },
      ),
    ).toBeVisible();

    await expect(name).toHaveAttribute(
      "aria-invalid",
      "true",
    );
  });

  test("cancels unsaved profile changes", async ({ page }) => {
    const section = profileSection(page);

    const name = section.getByLabel("Full name", {
      exact: true,
    });

    const originalName = await name.inputValue();

    await name.fill(`Unsaved ${randomUUID().slice(0, 8)}`);

    await section.getByRole("button", {
      name: "Cancel",
      exact: true,
    }).click();

    await expect(name).toHaveValue(originalName);

    await expect(
      section.getByRole("button", {
        name: "Save changes",
        exact: true,
      }),
    ).toBeDisabled();
  });

  test("updates the profile name successfully", async ({ page }) => {
    await withTemporaryName(page, async (name) => {
      await expect(
        profileSection(page).getByLabel("Full name", {
          exact: true,
        }),
      ).toHaveValue(name);

      await expect(
        page.getByRole("button", {
          name: `Account options for ${name}`,
          exact: true,
        }),
      ).toBeVisible();
    });
  });

  test("preserves the updated name after refresh", async ({ page }) => {
    await withTemporaryName(page, async (name) => {
      await page.reload();

      await expect(
        profileSection(page).getByLabel("Full name", {
          exact: true,
        }),
      ).toHaveValue(name);
    });
  });

  test("displays the updated name on the dashboard", async ({ page }) => {
    await withTemporaryName(page, async (name) => {
      await page.goto("/");

      const firstName = name.split(/\s+/)[0];

      await expect(
        page.getByRole("heading", {
          name: `Welcome back, ${firstName}!`,
          exact: true,
        }),
      ).toBeVisible();
    });
  });

  test("supports password visibility toggles", async ({ page }) => {
    const fields = [
      ["currentPassword", "current password"],
      ["newPassword", "new password"],
      ["confirmPassword", "confirm new password"],
    ];

    for (const [id, label] of fields) {
      const input = page.locator(`#${id}`);

      await expect(input).toHaveAttribute(
        "type",
        "password",
      );

      await securitySection(page).getByRole("button", {
        name: `Show ${label}`,
        exact: true,
      }).click();

      await expect(input).toHaveAttribute("type", "text");

      await securitySection(page).getByRole("button", {
        name: `Hide ${label}`,
        exact: true,
      }).click();

      await expect(input).toHaveAttribute(
        "type",
        "password",
      );
    }
  });

  test("rejects mismatched passwords", async ({ page }) => {
    await fillPasswords(
      page,
      `Dummy-Aa1!${randomUUID()}`,
      `Dummy-Bb2!${randomUUID()}`,
      `Dummy-Cc3!${randomUUID()}`,
    );

    await submitPassword(page);

    await expect(
      page.locator("#confirmPassword-error"),
    ).toHaveText("New passwords do not match.");

    await expect(
      page.locator("#confirmPassword"),
    ).toHaveAttribute("aria-invalid", "true");
  });

  test("rejects an incorrect current password", async ({ page }) => {
    const nextPassword = `Test-Aa1!${randomUUID()}`;

    await fillPasswords(
      page,
      `Incorrect-Aa1!${randomUUID()}`,
      nextPassword,
      nextPassword,
    );

    await submitPassword(page);

    await expect(
      securitySection(page).getByText(
        "Unable to update your password. Check your current password and try again.",
        { exact: true },
      ),
    ).toBeVisible({ timeout: 15000 });

    // Confirm the original credentials still work.
    const context = await page.context().browser()!
      .newContext();

    try {
      const verificationPage = await context.newPage();

      await login(verificationPage, "secondary");
    } finally {
      await context.close();
    }
  });

  test("cancels and clears password changes", async ({ page }) => {
    const dummyPassword = `Dummy-Aa1!${randomUUID()}`;

    await fillPasswords(
      page,
      dummyPassword,
      dummyPassword,
      dummyPassword,
    );

    await securitySection(page).getByRole("button", {
      name: "Show new password",
      exact: true,
    }).click();

    await securitySection(page).getByRole("button", {
      name: "Cancel",
      exact: true,
    }).click();

    for (const id of [
      "currentPassword",
      "newPassword",
      "confirmPassword",
    ]) {
      const input = page.locator(`#${id}`);

      await expect(input).toHaveValue("");
      await expect(input).toHaveAttribute(
        "type",
        "password",
      );
    }

    await expect(
      securitySection(page).getByRole("button", {
        name: "Update password",
        exact: true,
      }),
    ).toBeDisabled();
  });
});
