import { test, expect, type Page } from "@playwright/test";

import { login } from "./helpers/auth";

test.use({
  trace: "off",
  screenshot: "off",
  video: "off",
});

function navigationTrigger(page: Page) {
  return page.locator(
    'button[aria-label="Open navigation"]:visible',
  );
}

function navigationDialog(page: Page) {
  return page.locator(
    'dialog[aria-label="Navigation menu"][open]:visible',
  );
}

async function openNavigation(page: Page) {
  await expect(navigationTrigger(page)).toHaveCount(1);

  await navigationTrigger(page).click();

  await expect(navigationDialog(page)).toBeVisible();

  await expect(navigationTrigger(page)).toHaveAttribute(
    "aria-expanded",
    "true",
  );
}

async function verifyNavigationClosed(page: Page) {
  await expect(navigationDialog(page)).toHaveCount(0);

  await expect(navigationTrigger(page)).toHaveCount(1);

  await expect(navigationTrigger(page)).toHaveAttribute(
    "aria-expanded",
    "false",
  );
}

test.describe("Mobile navigation", () => {
  test.describe.configure({
    retries: 0,
    timeout: 60_000,
  });

  test.beforeEach(async ({ page }) => {
    await page.setViewportSize({
      width: 390,
      height: 844,
    });

    await login(page);
  });

  test("displays the hamburger menu on mobile", async ({
    page,
  }) => {
    await expect(navigationTrigger(page)).toBeVisible();

    await expect(navigationTrigger(page)).toHaveAttribute(
      "aria-expanded",
      "false",
    );
  });

  test("opens the mobile navigation drawer", async ({
    page,
  }) => {
    await openNavigation(page);

    const dialog = navigationDialog(page);

    for (const name of [
      "Overview",
      "Applications",
      "Settings",
    ]) {
      await expect(
        dialog.getByRole("link", {
          name,
          exact: true,
        }),
      ).toBeVisible();
    }
  });

  test("closes using the close button", async ({
    page,
  }) => {
    await openNavigation(page);

    await navigationDialog(page)
      .getByRole("button", {
        name: "Close navigation",
      })
      .click();

    await verifyNavigationClosed(page);
  });

  test("closes when clicking outside the drawer", async ({
    page,
  }) => {
    await openNavigation(page);

    const viewport = page.viewportSize();

    if (!viewport) {
      throw new Error("Viewport is unavailable.");
    }

    await page.mouse.click(
      viewport.width - 10,
      Math.floor(viewport.height / 2),
    );

    await verifyNavigationClosed(page);
  });

  test("closes using the Escape key", async ({
    page,
  }) => {
    await openNavigation(page);

    await page.keyboard.press("Escape");

    await verifyNavigationClosed(page);
  });

  test("restores focus to the hamburger button", async ({
    page,
  }) => {
    await openNavigation(page);

    await page.keyboard.press("Escape");

    await verifyNavigationClosed(page);

    await expect(navigationTrigger(page)).toBeFocused();
  });

  test("navigates to the applications page", async ({
    page,
  }) => {
    await openNavigation(page);

    await navigationDialog(page)
      .getByRole("link", {
        name: "Applications",
        exact: true,
      })
      .click();

    await expect(page).toHaveURL(
      /\/applications\/?$/,
    );

    await verifyNavigationClosed(page);
  });

  test("navigates to the add application page", async ({
    page,
  }) => {
    await openNavigation(page);

    await navigationDialog(page)
      .getByRole("link", {
        name: "Add application",
        exact: true,
      })
      .click();

    await expect(page).toHaveURL(
      /\/applications\/new\/?$/,
    );

    await expect(
      page.getByRole("heading", {
        name: "Add new application",
      }),
    ).toBeVisible();

    await verifyNavigationClosed(page);
  });

  test("navigates to the settings page", async ({
    page,
  }) => {
    await openNavigation(page);

    await navigationDialog(page)
      .getByRole("link", {
        name: "Settings",
        exact: true,
      })
      .click();

    await expect(page).toHaveURL(/\/settings\/?$/);

    await expect(
      page.getByRole("heading", {
        name: "Settings",
        exact: true,
        level: 1,
      }),
    ).toBeVisible();

    await verifyNavigationClosed(page);
  });

  test("navigates back to the dashboard", async ({
    page,
  }) => {
    await page.goto("/applications");

    await openNavigation(page);

    await navigationDialog(page)
      .getByRole("link", {
        name: "Overview",
        exact: true,
      })
      .click();

    await expect(page).toHaveURL(
      (url) => url.pathname === "/",
    );

    await expect(
      page.getByRole("heading", {
        name: /welcome back/i,
      }),
    ).toBeVisible();

    await verifyNavigationClosed(page);
  });

  test("highlights the active navigation page", async ({
    page,
  }) => {
    await page.goto("/applications");

    await openNavigation(page);

    await expect(
      navigationDialog(page).getByRole("link", {
        name: "Applications",
        exact: true,
      }),
    ).toHaveAttribute("aria-current", "page");

    await expect(
      navigationDialog(page).getByRole("link", {
        name: "Overview",
        exact: true,
      }),
    ).not.toHaveAttribute("aria-current", "page");
  });

  test("locks and restores background scrolling", async ({
    page,
  }) => {
    const originalOverflow = await page.evaluate(
      () => document.body.style.overflow,
    );

    await openNavigation(page);

    await expect
      .poll(() =>
        page.evaluate(
          () => document.body.style.overflow,
        ),
      )
      .toBe("hidden");

    await page.keyboard.press("Escape");

    await verifyNavigationClosed(page);

    await expect
      .poll(() =>
        page.evaluate(
          () => document.body.style.overflow,
        ),
      )
      .toBe(originalOverflow);
  });

  test("supports dark mode in the navigation drawer", async ({
    page,
  }) => {
    await page.goto("/settings");

    const darkOption = page.locator(
      'input[name="appearance-theme"][value="dark"]',
    );

    await expect(darkOption).toBeAttached();

    if (!(await darkOption.isChecked())) {
      await darkOption.locator("..").click();
    }

    await expect(page.locator("html")).toHaveClass(
      /\bdark\b/,
    );

    await openNavigation(page);

    await expect(
      navigationDialog(page),
    ).toHaveCSS(
      "background-color",
      "rgb(17, 28, 46)",
    );

    await page.keyboard.press("Escape");

    await verifyNavigationClosed(page);
  });

  test("does not introduce horizontal overflow", async ({
    page,
  }) => {
    async function verifyOverflow() {
      const dimensions = await page.evaluate(() => ({
        scrollWidth:
          document.documentElement.scrollWidth,
        clientWidth:
          document.documentElement.clientWidth,
      }));

      expect(
        dimensions.scrollWidth,
      ).toBeLessThanOrEqual(
        dimensions.clientWidth + 1,
      );
    }

    await verifyOverflow();

    await openNavigation(page);

    await verifyOverflow();

    await page.keyboard.press("Escape");

    await verifyNavigationClosed(page);

    await verifyOverflow();
  });

  test("supports tablet navigation", async ({
    page,
  }) => {
    await page.setViewportSize({
      width: 768,
      height: 1024,
    });

    await expect(navigationTrigger(page)).toBeVisible();

    await expect(
      page.getByRole("navigation", {
        name: "Main navigation",
        includeHidden: true,
      }),
    ).toBeHidden();

    await openNavigation(page);

    await expect(
      navigationDialog(page).getByRole("navigation", {
        name: "Mobile navigation",
      }),
    ).toBeVisible();

    await page.keyboard.press("Escape");

    await verifyNavigationClosed(page);
  });

  test("closes the drawer when switching to desktop", async ({
    page,
  }) => {
    const originalOverflow = await page.evaluate(
      () => document.body.style.overflow,
    );

    await openNavigation(page);

    await page.setViewportSize({
      width: 1440,
      height: 900,
    });

    await expect(navigationDialog(page)).toBeHidden();

    await expect(navigationTrigger(page)).toBeHidden();

    await expect(
      page.getByRole("navigation", {
        name: "Main navigation",
      }),
    ).toBeVisible();

    await expect
      .poll(() =>
        page.evaluate(
          () => document.body.style.overflow,
        ),
      )
      .toBe(originalOverflow);
  });
});
