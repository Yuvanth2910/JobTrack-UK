import { randomUUID } from "node:crypto";

import {
  test,
  expect,
  type Page,
  type BrowserContext,
} from "@playwright/test";

import { login } from "./helpers/auth";

import {
  createTestData,
  openApplicationForm,
  fillApplicationForm,
  submitApplication,
  cleanupApplication,
} from "./helpers/applications";

test.use({
  trace: "off",
  screenshot: "off",
  video: "off",
});

const uniqueId = randomUUID();

const companyName = `E2E-${uniqueId}`;
const jobTitle = `Search Engineer ${uniqueId}`;

function searchForm(page: Page) {
  return page.locator(
    'form[aria-label="Global application search"]:visible',
  );
}

function searchInput(page: Page) {
  return searchForm(page).getByRole("searchbox", {
    name: "Global search applications",
    exact: true,
  });
}

function searchButton(page: Page) {
  return searchForm(page).getByRole("button", {
    name: "Submit application search",
    exact: true,
  });
}

function filterInput(page: Page) {
  return page.locator(
    'input[id="application-search"]:visible',
  );
}

async function verifySearchUrl(
  page: Page,
  query: string,
) {
  await expect(page).toHaveURL((url) => {
    return (
      url.pathname === "/applications" &&
      (url.searchParams.get("search") ?? "") === query
    );
  });
}

async function submitSearch(
  page: Page,
  query: string,
  method: "enter" | "button" = "enter",
) {
  await expect(searchForm(page)).toHaveCount(1);

  await searchInput(page).fill(query);

  if (method === "button") {
    await searchButton(page).click();
  } else {
    await searchInput(page).press("Enter");
  }

  await verifySearchUrl(
    page,
    query.trim().slice(0, 100),
  );
}

async function verifyMatchingApplication(page: Page) {
  await expect(
    page.locator("main").getByRole("link", {
      name: companyName,
      exact: true,
    }).filter({ visible: true }),
  ).toBeVisible();
}

async function verifyNoHorizontalOverflow(page: Page) {
  await expect
    .poll(() =>
      page.evaluate(
        () =>
          document.documentElement.scrollWidth -
          document.documentElement.clientWidth,
      ),
    )
    .toBeLessThanOrEqual(1);
}

test.describe("Topbar application search", () => {
  test.describe.configure({
    mode: "default",
    retries: 0,
    timeout: 60_000,
  });

  let fixtureContext: BrowserContext;
  let fixturePage: Page;
  let fixtureCreated = false;

  test.beforeAll(async ({ browser }) => {
    fixtureContext = await browser.newContext();

    fixturePage = await fixtureContext.newPage();

    await login(fixturePage);

    await openApplicationForm(fixturePage);

    const application = createTestData({
      company: companyName,
      jobTitle,
    });

    await fillApplicationForm(
      fixturePage,
      application,
    );

    await submitApplication(fixturePage);

    fixtureCreated = true;
  });

  test.afterAll(async () => {
    try {
      if (fixtureCreated) {
        await cleanupApplication(
          fixturePage,
          companyName,
        );
      }
    } finally {
      await fixtureContext?.close();
    }
  });

  test.beforeEach(async ({ page }) => {
    await login(page);
  });

  test("displays the global search input", async ({
    page,
  }) => {
    await expect(searchForm(page)).toHaveCount(1);

    await expect(searchInput(page)).toBeVisible();

    await expect(searchButton(page)).toBeVisible();

    await expect(searchInput(page)).toHaveValue("");
  });

  test("searches by company name", async ({
    page,
  }) => {
    await submitSearch(page, companyName);

    await verifyMatchingApplication(page);
  });

  test("searches by job title", async ({
    page,
  }) => {
    await submitSearch(page, jobTitle);

    await verifyMatchingApplication(page);
  });

  test("submits a search using Enter", async ({
    page,
  }) => {
    await submitSearch(page, companyName, "enter");

    await verifyMatchingApplication(page);
  });

  test("submits a search using the search button", async ({
    page,
  }) => {
    await submitSearch(page, companyName, "button");

    await verifyMatchingApplication(page);
  });

  test("supports case-insensitive search", async ({
    page,
  }) => {
    await submitSearch(
      page,
      companyName.toLowerCase(),
    );

    await verifyMatchingApplication(page);
  });

  test("supports partial search matching", async ({
    page,
  }) => {
    await submitSearch(page, uniqueId.slice(0, 12));

    await verifyMatchingApplication(page);
  });

  test("displays an empty state for unmatched searches", async ({
    page,
  }) => {
    await submitSearch(
      page,
      `NoMatch-${randomUUID()}`,
    );

    await expect(
      page.getByText("No matching applications", {
        exact: true,
      }).filter({ visible: true }),
    ).toBeVisible();
  });

  test("trims leading and trailing whitespace", async ({
    page,
  }) => {
    await submitSearch(
      page,
      `   ${companyName}   `,
    );

    await verifySearchUrl(page, companyName);

    await verifyMatchingApplication(page);
  });

  test("clears the search input", async ({
    page,
  }) => {
    await searchInput(page).fill(companyName);

    await searchForm(page)
      .getByRole("button", {
        name: "Clear application search",
        exact: true,
      })
      .click();

    await expect(searchInput(page)).toHaveValue("");

    await expect(
      searchForm(page).getByRole("button", {
        name: "Clear application search",
        exact: true,
      }),
    ).toHaveCount(0);
  });

  test("submits an empty search", async ({
    page,
  }) => {
    await submitSearch(page, "");

    await expect(page).toHaveURL(
      (url) =>
        url.pathname === "/applications" &&
        url.search === "",
    );
  });

  test("treats whitespace-only search as empty", async ({
    page,
  }) => {
    await submitSearch(page, "     ");

    await expect(page).toHaveURL(
      (url) =>
        url.pathname === "/applications" &&
        url.search === "",
    );
  });

  test("resets existing filters and pagination", async ({
    page,
  }) => {
    await page.goto(
      "/applications?status=Rejected&type=Part-time&sort=oldest&page=2",
    );

    await expect(filterInput(page)).toBeVisible();

    await submitSearch(page, companyName);

    await expect(page).toHaveURL((url) => {
      return (
        url.pathname === "/applications" &&
        url.searchParams.get("search") === companyName &&
        !url.searchParams.has("status") &&
        !url.searchParams.has("type") &&
        !url.searchParams.has("sort") &&
        !url.searchParams.has("page")
      );
    });

    await verifyMatchingApplication(page);
  });

  test("synchronises the application filter input", async ({
    page,
  }) => {
    await submitSearch(page, companyName);

    await expect(filterInput(page)).toHaveValue(
      companyName,
    );
  });

  test("supports successive searches", async ({
    page,
  }) => {
    await submitSearch(page, companyName);

    await verifyMatchingApplication(page);

    const unmatched = `NoMatch-${randomUUID()}`;

    await submitSearch(page, unmatched);

    await expect(filterInput(page)).toHaveValue(
      unmatched,
    );

    await expect(
      page.getByText("No matching applications", {
        exact: true,
      }).filter({ visible: true }),
    ).toBeVisible();

    await submitSearch(page, jobTitle);

    await expect(filterInput(page)).toHaveValue(
      jobTitle,
    );

    await verifyMatchingApplication(page);
  });

  test("searches from the settings page", async ({
    page,
  }) => {
    await page.goto("/settings");

    await expect(
      page.getByRole("heading", {
        name: "Settings",
        exact: true,
        level: 1,
      }),
    ).toBeVisible();

    await submitSearch(page, companyName);

    await verifyMatchingApplication(page);
  });

  test("encodes special characters in search URLs", async ({
    page,
  }) => {
    const query = "Research & Development + AI #1";

    await submitSearch(page, query);

    await expect(filterInput(page)).toHaveValue(query);

    await expect(page).toHaveURL(
      (url) =>
        url.searchParams.get("search") === query &&
        url.hash === "",
    );
  });

  test("limits search input to 100 characters", async ({
    page,
  }) => {
    await expect(searchInput(page)).toHaveAttribute(
      "maxlength",
      "100",
    );

    await searchInput(page).fill("A".repeat(120));

    await expect
      .poll(async () =>
        (await searchInput(page).inputValue()).length,
      )
      .toBe(100);
  });

  test("supports mobile and narrow mobile search", async ({
    page,
  }) => {
    for (const width of [390, 320]) {
      await page.setViewportSize({
        width,
        height: 844,
      });

      await page.goto("/");

      await expect(searchInput(page)).toBeVisible();

      await verifyNoHorizontalOverflow(page);

      await submitSearch(page, companyName);

      await verifyMatchingApplication(page);

      await verifyNoHorizontalOverflow(page);
    }
  });

  test("supports search in dark mode", async ({
    page,
  }) => {
    await page.goto("/settings");

    const darkOption = page.locator(
      'input[name="appearance-theme"][value="dark"]:visible',
    );

    const option = page.locator(
      'input[name="appearance-theme"][value="dark"]',
    );

    await expect(option).toBeAttached();

    if (!(await option.isChecked())) {
      await option.locator("..").click();
    }

    await expect(page.locator("html")).toHaveClass(
      /\bdark\b/,
    );

    await expect(darkOption.or(option).first()).toBeChecked();

    await submitSearch(page, companyName);

    await verifyMatchingApplication(page);

    await expect(page.locator("html")).toHaveClass(
      /\bdark\b/,
    );
  });
});
