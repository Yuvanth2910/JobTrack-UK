import {
  test,
  expect,
  type Page,
  type BrowserContext,
} from "@playwright/test";

import { randomUUID } from "node:crypto";

import { login } from "./helpers/auth";

import {
  createTestData,
  openApplicationForm,
  fillApplicationForm,
  submitApplication,
  cleanupApplication,
  type TestApplication,
} from "./helpers/applications";

test.use({
  trace: "off",
  screenshot: "off",
  video: "off",
});

const marker = `FilterTest-${randomUUID()}`;

const applications: TestApplication[] = Array.from(
  { length: 12 },
  (_, index) =>
    createTestData({
      jobTitle:
        `${marker} ${index === 0 ? "AI_Engineer" : "Software Engineer"} ${index + 1}`,
      location: "Guildford, UK",
      applicationDate:
        `2026-12-${String(index + 1).padStart(2, "0")}`,
      status: index % 2 === 0 ? "Applied" : "Interview",
      jobType: index % 3 === 0 ? "Placement" : "Full-time",
    }),
);

const attemptedCompanies = new Set<string>();

let context: BrowserContext;
let page: Page;

function filterForm() {
  return page.locator("form").filter({
    has: page.getByRole("heading", {
      name: "Search and filters",
      exact: true,
    }),
  });
}

function applicationRows() {
  return page.locator("table:visible tbody tr");
}

function applicationRow(company: string) {
  return applicationRows().filter({
    has: page.getByRole("link", {
      name: company,
      exact: true,
    }),
  });
}

function pagination() {
  return page.getByRole("navigation", {
    name: "Applications pagination",
    exact: true,
  });
}

async function openListing(
  filters: Record<string, string> = {},
) {
  const params = new URLSearchParams({
    search: marker,
    ...filters,
  });

  await page.goto(
    `/applications?${params.toString()}`,
  );

  await expect(
    page.getByRole("heading", {
      name: "My applications",
      exact: true,
    }),
  ).toBeVisible();

  await expect(filterForm()).toBeVisible();
}

async function applyFilters(filters: {
  search?: string;
  status?: string;
  type?: string;
  sort?: string;
}) {
  const form = filterForm();

  if (filters.search !== undefined) {
    await form
      .getByLabel("Search applications", {
        exact: true,
      })
      .fill(filters.search);
  }

  if (filters.status !== undefined) {
    await form
      .getByLabel("Application status", {
        exact: true,
      })
      .selectOption(filters.status);
  }

  if (filters.type !== undefined) {
    await form
      .getByLabel("Employment type", {
        exact: true,
      })
      .selectOption(filters.type);
  }

  if (filters.sort !== undefined) {
    await form
      .getByLabel("Sort by", {
        exact: true,
      })
      .selectOption(filters.sort);
  }

  await form
    .getByRole("button", {
      name: "Apply filters",
      exact: true,
    })
    .click();

  await expect(page).toHaveURL((url) => {
    if (url.pathname !== "/applications") {
      return false;
    }

    const defaults: Record<string, string> = {
      search: "",
      status: "all",
      type: "all",
      sort: "newest",
    };

    for (const [key, value] of Object.entries(filters)) {
      const actual =
        url.searchParams.get(key) ?? defaults[key];

      if (actual !== value) {
        return false;
      }
    }

    return !url.searchParams.has("page");
  });

  await expect(filterForm()).toHaveAttribute(
    "aria-busy",
    "false",
  );
}

async function expectRows(
  expected: TestApplication[],
) {
  await expect(applicationRows()).toHaveCount(
    expected.length,
  );

  for (const application of expected) {
    await expect(
      applicationRow(application.company),
    ).toBeVisible();
  }
}

async function expectOrder(
  expected: TestApplication[],
) {
  await expect(applicationRows()).toHaveCount(
    expected.length,
  );

  for (const [index, application] of expected.entries()) {
    await expect(
      applicationRows()
        .nth(index)
        .getByRole("link", {
          name: application.company,
          exact: true,
        }),
    ).toBeVisible();
  }
}

async function expectPage(
  current: number,
  total: number,
) {
  await expect(
    pagination().locator('[aria-current="page"]'),
  ).toHaveText(`Page ${current} of ${total}`);
}

test.describe("Application search and pagination", () => {
  test.describe.configure({
    mode: "serial",
    retries: 0,
    timeout: 60000,
  });

  test.beforeAll(async ({ browser }, testInfo) => {
    testInfo.setTimeout(180000);

    context = await browser.newContext();
    page = await context.newPage();

    await login(page);

    for (const application of applications) {
      attemptedCompanies.add(application.company);

      await openApplicationForm(page);
      await fillApplicationForm(page, application);
      await submitApplication(page);
    }

    await openListing();

    await expect(applicationRows()).toHaveCount(10);
    await expectPage(1, 2);
  });

  test.afterAll(async ({}, testInfo) => {
    testInfo.setTimeout(180000);

    const errors: unknown[] = [];

    try {
      if (page && !page.isClosed()) {
        for (const company of attemptedCompanies) {
          try {
            await cleanupApplication(page, company);
          } catch (error) {
            errors.push(error);
          }
        }
      } else if (attemptedCompanies.size > 0) {
        errors.push(
          new Error("Test page unavailable for cleanup."),
        );
      }
    } finally {
      await context?.close();
    }

    if (errors.length > 0) {
      throw new AggregateError(
        errors,
        "One or more test application cleanup operations failed.",
      );
    }
  });

  test.beforeEach(async () => {
    await openListing();
  });

  test("displays search and filter controls", async () => {
    const form = filterForm();

    await expect(
      form.getByLabel("Search applications", {
        exact: true,
      }),
    ).toBeVisible();

    await expect(
      form.getByLabel("Application status", {
        exact: true,
      }),
    ).toHaveValue("all");

    await expect(
      form.getByLabel("Employment type", {
        exact: true,
      }),
    ).toHaveValue("all");

    await expect(
      form.getByLabel("Sort by", {
        exact: true,
      }),
    ).toHaveValue("newest");

    await expect(
      form.getByRole("button", {
        name: "Apply filters",
        exact: true,
      }),
    ).toBeEnabled();

    await expect(
      form.getByRole("button", {
        name: "Reset filters",
        exact: true,
      }),
    ).toBeEnabled();
  });

  test("searches by company name", async () => {
    const application = applications[0];

    await applyFilters({
      search: application.company,
    });

    await expectRows([application]);
  });

  test("searches by job title", async () => {
    const application = applications[0];

    await applyFilters({
      search: application.jobTitle,
    });

    await expectRows([application]);
  });

  test("supports case insensitive searching", async () => {
    const application = applications[0];

    await applyFilters({
      search: application.company.toUpperCase(),
    });

    await expectRows([application]);
  });

  test("supports partial search matches", async () => {
    const application = applications[0];

    await applyFilters({
      search: application.company.slice(0, 22),
    });

    await expectRows([application]);
  });

  test("displays an empty state for unmatched searches", async () => {
    await applyFilters({
      search: `Missing-${randomUUID()}`,
    });

    await expect(
      page.getByRole("heading", {
        name: "No matching applications",
        exact: true,
      }),
    ).toBeVisible();

    await expect(applicationRows()).toHaveCount(0);
    await expect(pagination()).toHaveCount(0);
  });

  test("handles special search characters", async () => {
    await applyFilters({
      search: `${marker} AI_Engineer`,
    });

    await expectRows([applications[0]]);

    await applyFilters({
      search: `${marker} AI%Engineer`,
    });

    await expect(
      page.getByRole("heading", {
        name: "No matching applications",
        exact: true,
      }),
    ).toBeVisible();

    await expect(applicationRows()).toHaveCount(0);
  });

  test("filters by application status", async () => {
    await applyFilters({
      status: "Interview",
    });

    const expected = applications.filter(
      (application) => application.status === "Interview",
    );

    await expectRows(expected);
  });

  test("filters by employment type", async () => {
    await applyFilters({
      type: "Placement",
    });

    const expected = applications.filter(
      (application) => application.jobType === "Placement",
    );

    await expectRows(expected);
  });

  test("combines search status and employment type", async () => {
    await applyFilters({
      search: marker,
      status: "Interview",
      type: "Placement",
    });

    const expected = applications.filter(
      (application) =>
        application.status === "Interview" &&
        application.jobType === "Placement",
    );

    await expectRows(expected);
  });

  test("sorts applications newest first", async () => {
    await openListing({
      sort: "oldest",
    });

    await applyFilters({
      sort: "newest",
    });

    const expected = [...applications]
      .reverse()
      .slice(0, 10);

    await expectOrder(expected);
  });

  test("sorts applications oldest first", async () => {
    await applyFilters({
      sort: "oldest",
    });

    await expectOrder(
      applications.slice(0, 10),
    );
  });

  test("resets search and filters", async () => {
    await applyFilters({
      status: "Interview",
      type: "Placement",
      sort: "oldest",
    });

    await filterForm()
      .getByRole("button", {
        name: "Reset filters",
        exact: true,
      })
      .click();

    await expect(page).toHaveURL(
      (url) =>
        url.pathname === "/applications" &&
        url.search === "",
    );

    const form = filterForm();

    await expect(
      form.getByLabel("Search applications", {
        exact: true,
      }),
    ).toHaveValue("");

    await expect(
      form.getByLabel("Application status", {
        exact: true,
      }),
    ).toHaveValue("all");

    await expect(
      form.getByLabel("Employment type", {
        exact: true,
      }),
    ).toHaveValue("all");

    await expect(
      form.getByLabel("Sort by", {
        exact: true,
      }),
    ).toHaveValue("newest");

    await expect(
      page.getByRole("heading", {
        name: "All applications",
        exact: true,
      }),
    ).toBeVisible();
  });

  test("limits results to ten applications per page", async () => {
    await expect(applicationRows()).toHaveCount(10);

    await expectPage(1, 2);

    await expect(
      page.getByText(
        "Showing 1–10 of 12 applications",
        { exact: true },
      ),
    ).toBeVisible();

    await expect(
      pagination().locator('[aria-disabled="true"]'),
    ).toHaveText("Previous");
  });

  test("navigates to the next page", async () => {
    await pagination()
      .getByRole("link", {
        name: "Next",
        exact: true,
      })
      .click();

    await expect(page).toHaveURL(
      (url) => url.searchParams.get("page") === "2",
    );

    await expectPage(2, 2);

    await expectOrder([
      applications[1],
      applications[0],
    ]);

    await expect(
      page.getByText(
        "Showing 11–12 of 12 applications",
        { exact: true },
      ),
    ).toBeVisible();

    await expect(
      pagination().locator('[aria-disabled="true"]'),
    ).toHaveText("Next");
  });

  test("navigates to the previous page", async () => {
    await openListing({
      page: "2",
    });

    await expectPage(2, 2);

    await pagination()
      .getByRole("link", {
        name: "Previous",
        exact: true,
      })
      .click();

    await expect(page).toHaveURL(
      (url) => !url.searchParams.has("page"),
    );

    await expectPage(1, 2);

    await expectOrder(
      [...applications].reverse().slice(0, 10),
    );
  });

  test("preserves search and sorting during pagination", async () => {
    await applyFilters({
      sort: "oldest",
    });

    await pagination()
      .getByRole("link", {
        name: "Next",
        exact: true,
      })
      .click();

    await expect(page).toHaveURL(
      (url) =>
        url.searchParams.get("search") === marker &&
        url.searchParams.get("sort") === "oldest" &&
        url.searchParams.get("page") === "2",
    );

    await expectPage(2, 2);

    await expectOrder(
      applications.slice(10),
    );

    await expect(
      filterForm().getByLabel(
        "Search applications",
        { exact: true },
      ),
    ).toHaveValue(marker);

    await expect(
      filterForm().getByLabel(
        "Sort by",
        { exact: true },
      ),
    ).toHaveValue("oldest");
  });

  test("handles invalid page parameters", async () => {
    for (const invalidPage of [
      "-1",
      "abc",
      "0",
      "1.5",
    ]) {
      await openListing({
        page: invalidPage,
      });

      await expectPage(1, 2);

      await expectOrder(
        [...applications].reverse().slice(0, 10),
      );
    }
  });

  test("handles out of range page numbers", async () => {
    await openListing({
      page: "99999",
    });

    await expectPage(2, 2);

    await expectOrder([
      applications[1],
      applications[0],
    ]);

    await openListing({
      search: `Missing-${randomUUID()}`,
      page: "99999",
    });

    await expect(
      page.getByRole("heading", {
        name: "No matching applications",
        exact: true,
      }),
    ).toBeVisible();

    await expect(applicationRows()).toHaveCount(0);
  });

  test("handles invalid filter parameters", async () => {
    await openListing({
      status: "invalid",
      type: "invalid",
      sort: "invalid",
    });

    const form = filterForm();

    await expect(
      form.getByLabel("Application status", {
        exact: true,
      }),
    ).toHaveValue("all");

    await expect(
      form.getByLabel("Employment type", {
        exact: true,
      }),
    ).toHaveValue("all");

    await expect(
      form.getByLabel("Sort by", {
        exact: true,
      }),
    ).toHaveValue("newest");

    await expectPage(1, 2);

    await expectOrder(
      [...applications].reverse().slice(0, 10),
    );
  });
});
