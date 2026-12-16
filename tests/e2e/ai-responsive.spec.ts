import { test, expect, type Page } from "@playwright/test";

import { login } from "./helpers/auth";

test.use({
  trace: "off",
  screenshot: "off",
  video: "off",
});

const routes = [
  { name: "JobTrack AI", path: "/ai" },
  { name: "Job Description Analyser", path: "/ai/job-description" },
  { name: "CV Analyser", path: "/ai/cv-analysis" },
  { name: "Interview Coach", path: "/ai/interview-coach" },
  { name: "Writing Assistant", path: "/ai/writing-assistant" },
  { name: "Learning Roadmap", path: "/ai/learning-roadmap" },
  { name: "Career Insights", path: "/ai/career-insights" },
];

const viewports = [
  { name: "Small mobile", width: 375, height: 667 },
  { name: "Mobile", width: 390, height: 844 },
  { name: "Tablet", width: 768, height: 1024 },
  { name: "Laptop", width: 1280, height: 800 },
  { name: "Desktop", width: 1440, height: 900 },
];

async function waitForAIPage(page: Page) {
  await expect(
    page.getByRole("heading", { level: 1 })
  ).toBeVisible({ timeout: 30_000 });

  const main = page.locator("main");

  await expect(main).toHaveCount(1, {
    timeout: 30_000,
  });

  await expect(
    page.locator("#main-content")
  ).toHaveCount(1);

  await expect(main).toBeVisible();

  await expect(
    main.getByRole("heading", { level: 1 })
  ).toBeVisible();

  await expect.poll(async () => {
    return main
      .locator('[aria-busy="true"]:visible')
      .count();
  }, {
    timeout: 30_000,
  }).toBe(0);

  return main;
}

async function verifyOverflow(page: Page) {
  const dimensions = await page.evaluate(() => {
    const main = document.querySelector("main");

    if (!main) {
      throw new Error("Main content is missing.");
    }

    return {
      documentWidth: document.documentElement.scrollWidth,
      viewportWidth: document.documentElement.clientWidth,
      mainWidth: main.scrollWidth,
      mainClientWidth: main.clientWidth,
    };
  });

  expect(dimensions.documentWidth).toBeLessThanOrEqual(
    dimensions.viewportWidth + 1
  );

  expect(dimensions.mainWidth).toBeLessThanOrEqual(
    dimensions.mainClientWidth + 1
  );
}

test.describe("AI responsive design and accessibility", () => {
  test.describe.configure({
    retries: 0,
    timeout: 60_000,
  });

  test.beforeEach(async ({ page }) => {
    await login(page);
  });

  for (const route of routes) {
    for (const viewport of viewports) {
      test(`${route.name} — ${viewport.name}`, async ({ page }) => {
        await page.setViewportSize({
          width: viewport.width,
          height: viewport.height,
        });

        await page.goto(route.path);

        await expect(page).toHaveURL(
          (url) => url.pathname === route.path
        );

        await waitForAIPage(page);

        await verifyOverflow(page);

        if (viewport.width < 1024) {
          await expect(
            page.getByRole("button", {
              name: "Open navigation",
            })
          ).toBeVisible();
        } else {
          await expect(
            page.getByRole("navigation", {
              name: "Main navigation",
            })
          ).toBeVisible();
        }
      });
    }
  }

  test("supports dark mode across all AI pages", async ({ page }) => {
    test.setTimeout(120_000);

    await page.goto("/settings");

    const darkOption = page.locator(
      'input[name="appearance-theme"][value="dark"]'
    );

    await expect(darkOption).toBeAttached();

    if (!(await darkOption.isChecked())) {
      await darkOption.locator("..").click();
    }

    for (const route of routes) {
      await page.goto(route.path);

      await expect(page.locator("html")).toHaveClass(
        /\bdark\b/
      );

      await waitForAIPage(page);

      await verifyOverflow(page);
    }
  });

  test("mobile navigation exposes all AI features", async ({ page }) => {
    await page.setViewportSize({
      width: 375,
      height: 667,
    });

    await page.goto("/ai");
    await waitForAIPage(page);

    const trigger = page.getByRole("button", {
      name: "Open navigation",
    });

    await trigger.click();

    const dialog = page.getByRole("dialog", {
      name: "Navigation menu",
    });

    await expect(dialog).toBeVisible();

    for (const route of routes) {
      const link = dialog.locator(
        `a[href="${route.path}"]`
      );

      await expect(link).toHaveCount(1);

      await link.scrollIntoViewIfNeeded();

      await expect(link).toBeInViewport();
    }

    await page.keyboard.press("Escape");

    await expect(dialog).toBeHidden();
    await expect(trigger).toBeFocused();
  });

  test("desktop sidebar scrolls to the final navigation item", async ({ page }) => {
    await page.setViewportSize({
      width: 1280,
      height: 600,
    });

    await page.goto("/ai");
    await waitForAIPage(page);

    const settings = page.getByRole("navigation", {
      name: "Main navigation",
    }).getByRole("link", {
      name: "Settings",
      exact: true,
    });

    await settings.scrollIntoViewIfNeeded();

    await expect(settings).toBeInViewport();
  });

  test("skip link moves keyboard focus to main content", async ({ page }) => {
    await page.goto("/ai");
    await waitForAIPage(page);

    const skipLink = page.getByRole("link", {
      name: "Skip to main content",
    });

    await skipLink.focus();

    await expect(skipLink).toBeFocused();

    await page.keyboard.press("Enter");

    await expect(
      page.locator("#main-content")
    ).toBeFocused();
  });
});
