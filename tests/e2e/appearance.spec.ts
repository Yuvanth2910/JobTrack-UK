import { test, expect, type Page } from "@playwright/test";

import { login } from "./helpers/auth";

test.use({
  trace: "off",
  screenshot: "off",
  video: "off",
});

type Theme = "light" | "dark" | "system";
type ResolvedTheme = "light" | "dark";

const themeColours = {
  light: {
    background: "#f8fafc",
    foreground: "#0f172a",
  },
  dark: {
    background: "#0b1120",
    foreground: "#f1f5f9",
  },
};

function themeOption(page: Page, theme: Theme) {
  return page.locator(
    `input[name="appearance-theme"][value="${theme}"]`,
  );
}

async function openSettings(page: Page) {
  await page.goto("/settings");

  await expect(
    page.getByRole("heading", {
      name: "Settings",
      exact: true,
    }),
  ).toBeVisible();

  await expect(themeOption(page, "light"))
    .toBeAttached();
}

async function openDashboard(page: Page) {
  await page.goto("/");

  await expect(
    page.getByRole("heading", {
      name: /^Welcome back/,
    }),
  ).toBeVisible();

  await expect(
    page.getByRole("heading", {
      name: "Job search overview",
      exact: true,
    }),
  ).toBeVisible();

  await expect(
    page.getByRole("heading", {
      name: "Recent applications",
      exact: true,
    }),
  ).toBeVisible();
}

async function selectTheme(page: Page, theme: Theme) {
  const option = themeOption(page, theme);

  await expect(option).toBeAttached();

  const savedTheme = await page.evaluate(() =>
    localStorage.getItem("theme"),
  );

  if ((await option.isChecked()) && savedTheme !== theme) {
    const alternative: Theme =
      theme === "light" ? "dark" : "light";

    const alternativeOption = themeOption(
      page,
      alternative,
    );

    await alternativeOption.locator("..").click();

    await expect(alternativeOption).toBeChecked();

    await expect.poll(async () => {
      return page.evaluate(() =>
        localStorage.getItem("theme"),
      );
    }).toBe(alternative);
  }

  if (!(await option.isChecked())) {
    await option.locator("..").click();
  }

  await expect(option).toBeChecked();

  await expect.poll(async () => {
    return page.evaluate(() =>
      localStorage.getItem("theme"),
    );
  }).toBe(theme);
}

async function verifyTheme(
  page: Page,
  theme: ResolvedTheme,
) {
  const opposite = theme === "light" ? "dark" : "light";

  await expect(page.locator("html"))
    .toHaveClass(new RegExp(`\\b${theme}\\b`));

  await expect(page.locator("html"))
    .not.toHaveClass(new RegExp(`\\b${opposite}\\b`));

  await expect.poll(async () => {
    return page.evaluate(() => {
      const styles = getComputedStyle(
        document.documentElement,
      );

      return {
        background: styles
          .getPropertyValue("--background")
          .trim(),
        foreground: styles
          .getPropertyValue("--foreground")
          .trim(),
      };
    });
  }).toEqual(themeColours[theme]);

  await expect.poll(async () => {
    return page.evaluate(() =>
      getComputedStyle(
        document.documentElement,
      ).colorScheme,
    );
  }).toBe(theme);
}

async function verifyNoHorizontalOverflow(page: Page) {
  await expect.poll(async () => {
    return page.evaluate(() => {
      return (
        document.documentElement.scrollWidth <=
        document.documentElement.clientWidth + 1
      );
    });
  }).toBe(true);
}

async function verifyDashboardLayout(
  page: Page,
  width: number,
  height: number,
  sidebarVisible: boolean,
) {
  await page.setViewportSize({ width, height });

  await openDashboard(page);

  const sidebar = page.getByRole("complementary");

  if (sidebarVisible) {
    await expect(sidebar).toBeVisible();
  } else {
    await expect(sidebar).toBeHidden();
  }

  await expect(
    page.getByRole("main"),
  ).toBeVisible();

  await expect(
    page.getByRole("banner"),
  ).toBeVisible();

  await expect(
    page.getByRole("button", {
      name: /^Account options for /,
    }),
  ).toBeVisible();

  for (const title of [
    "Total applications",
    "Interviews",
    "Awaiting response",
    "Response rate",
  ]) {
    await expect(
      page.getByRole("main").getByText(title, {
        exact: true,
      }).first(),
    ).toBeVisible();
  }

  await verifyNoHorizontalOverflow(page);
}

test.describe("Theme and appearance", () => {
  test.describe.configure({
    retries: 0,
    timeout: 60000,
  });

  test.beforeEach(async ({ page }) => {
    await login(page);
    await openSettings(page);
  });

  test("displays all three appearance options", async ({
    page,
  }) => {
    await expect(
      page.getByRole("heading", {
        name: "Appearance",
        exact: true,
      }),
    ).toBeVisible();

    await expect(
      page.getByText("Theme preference", {
        exact: true,
      }),
    ).toBeVisible();

    await expect(
      page.locator('input[name="appearance-theme"]'),
    ).toHaveCount(3);

    for (const theme of [
      "light",
      "dark",
      "system",
    ] as const) {
      await expect(themeOption(page, theme))
        .toBeAttached();
    }

    await expect(
      page.locator(
        'input[name="appearance-theme"]:checked',
      ),
    ).toHaveCount(1);

    await expect(
      page.getByText(
        "Preferences are saved automatically",
        { exact: true },
      ),
    ).toBeVisible();
  });

  test("switches to light mode", async ({ page }) => {
    await selectTheme(page, "dark");
    await verifyTheme(page, "dark");

    await selectTheme(page, "light");
    await verifyTheme(page, "light");
  });

  test("switches to dark mode", async ({ page }) => {
    await selectTheme(page, "light");
    await verifyTheme(page, "light");

    await selectTheme(page, "dark");
    await verifyTheme(page, "dark");
  });

  test("follows the system light preference", async ({
    page,
  }) => {
    await page.emulateMedia({
      colorScheme: "light",
    });

    await selectTheme(page, "system");
    await verifyTheme(page, "light");
  });

  test("follows the system dark preference", async ({
    page,
  }) => {
    await page.emulateMedia({
      colorScheme: "dark",
    });

    await selectTheme(page, "system");
    await verifyTheme(page, "dark");

    await page.emulateMedia({
      colorScheme: "light",
    });

    await verifyTheme(page, "light");

    await expect(
      themeOption(page, "system"),
    ).toBeChecked();
  });

  test("preserves the theme after refreshing", async ({
    page,
  }) => {
    await selectTheme(page, "dark");
    await verifyTheme(page, "dark");

    await page.reload();

    await expect(
      themeOption(page, "dark"),
    ).toBeChecked();

    await verifyTheme(page, "dark");

    await selectTheme(page, "light");

    await page.reload();

    await expect(
      themeOption(page, "light"),
    ).toBeChecked();

    await verifyTheme(page, "light");
  });

  test("preserves the theme across page navigation", async ({
    page,
  }) => {
    await selectTheme(page, "dark");

    const sidebar = page.getByRole("complementary");

    await sidebar.getByRole("link", {
      name: "Overview",
      exact: true,
    }).click();

    await expect(
      page.getByRole("heading", {
        name: /^Welcome back/,
      }),
    ).toBeVisible();

    await verifyTheme(page, "dark");

    await sidebar.getByRole("link", {
      name: "Applications",
      exact: true,
    }).click();

    await expect(
      page.getByRole("heading", {
        name: "My applications",
        exact: true,
      }),
    ).toBeVisible();

    await verifyTheme(page, "dark");

    await sidebar.getByRole("link", {
      name: "Settings",
      exact: true,
    }).click();

    await expect(
      themeOption(page, "dark"),
    ).toBeChecked();

    await verifyTheme(page, "dark");
  });

  test("supports the topbar theme toggle", async ({
    page,
  }) => {
    await selectTheme(page, "light");

    await page.getByRole("button", {
      name: "Switch to dark mode",
      exact: true,
    }).click();

    await verifyTheme(page, "dark");

    await expect(
      themeOption(page, "dark"),
    ).toBeChecked();

    await page.getByRole("button", {
      name: "Switch to light mode",
      exact: true,
    }).click();

    await verifyTheme(page, "light");

    await expect(
      themeOption(page, "light"),
    ).toBeChecked();
  });
});

test.describe("Responsive layouts", () => {
  test.describe.configure({
    retries: 0,
    timeout: 60000,
  });

  test.beforeEach(async ({ page }) => {
    await login(page);
  });

  test("displays the desktop dashboard correctly", async ({
    page,
  }) => {
    await verifyDashboardLayout(
      page,
      1440,
      900,
      true,
    );

    await expect(
      page.getByRole("complementary").getByRole("link", {
        name: "Overview",
        exact: true,
      }),
    ).toHaveAttribute("aria-current", "page");
  });

  test("displays the tablet dashboard correctly", async ({
    page,
  }) => {
    await verifyDashboardLayout(
      page,
      768,
      1024,
      false,
    );
  });

  test("displays the mobile dashboard correctly", async ({
    page,
  }) => {
    await verifyDashboardLayout(
      page,
      390,
      844,
      false,
    );

    await page.getByRole("button", {
      name: /^Account options for /,
    }).click();

    const dropdown = page.locator("#account-dropdown");

    await expect(dropdown).toBeVisible();

    await expect(
      dropdown.getByRole("link", {
        name: "Account settings",
        exact: true,
      }),
    ).toBeVisible();

    await verifyNoHorizontalOverflow(page);

    await page.keyboard.press("Escape");

    await expect(dropdown).toBeHidden();
  });

  test("displays mobile application and settings forms", async ({
    page,
  }) => {
    await page.setViewportSize({
      width: 390,
      height: 844,
    });

    await page.goto("/applications/new");

    await expect(
      page.getByRole("heading", {
        name: "Add new application",
        exact: true,
      }),
    ).toBeVisible();

    for (const field of [
      "company",
      "jobTitle",
      "location",
      "jobType",
      "applicationDate",
      "status",
      "salary",
      "jobUrl",
      "notes",
    ]) {
      await expect(
        page.locator(`#${field}`),
      ).toBeVisible();
    }

    await expect(
      page.getByRole("button", {
        name: "Submit application",
        exact: true,
      }),
    ).toBeVisible();

    await verifyNoHorizontalOverflow(page);

    await openSettings(page);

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

    await expect(
      page.getByLabel("Full name", {
        exact: true,
      }),
    ).toBeVisible();

    await expect(
      page.locator("#currentPassword"),
    ).toBeVisible();

    await selectTheme(page, "dark");
    await verifyTheme(page, "dark");
    await verifyNoHorizontalOverflow(page);

    await selectTheme(page, "light");
    await verifyTheme(page, "light");
    await verifyNoHorizontalOverflow(page);
  });
});
