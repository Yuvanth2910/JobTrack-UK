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
  findApplication,
  cleanupApplication,
  type TestApplication,
} from "./helpers/applications";

test.use({
  trace: "off",
  screenshot: "off",
  video: "off",
});

const STATUSES = [
  "Applied",
  "Under Review",
  "Interview",
  "Offer",
  "Rejected",
  "Withdrawn",
] as const;

type Status = (typeof STATUSES)[number];

type StatusCounts = Record<Status, number>;

const applications = STATUSES.map((status, index) =>
  createTestData({
    jobTitle: `Dashboard Test Engineer ${index + 1}`,
    status,
    applicationDate:
      `2026-12-${String(12 - index).padStart(2, "0")}`,
  }),
);

const attemptedCompanies = new Set<string>();

let context: BrowserContext;
let page: Page;
let baseline: StatusCounts;
let expectedCounts: StatusCounts;
let expectedGreeting: string;

function overview() {
  return page.locator("section").filter({
    has: page.getByRole("heading", {
      name: "Job search overview",
      exact: true,
    }),
  });
}

function recentApplications() {
  return page.locator("section").filter({
    has: page.getByRole("heading", {
      name: "Recent applications",
      exact: true,
    }),
  });
}

function recentRows() {
  return recentApplications().locator("tbody tr");
}

function statValue(title: string) {
  return page
    .locator("main p")
    .filter({
      hasText: new RegExp(`^${title}$`),
    })
    .locator("../..")
    .getByRole("heading", { level: 3 });
}

function statusGroup(status: Status) {
  return overview()
    .getByRole("progressbar", {
      name: `${status} applications`,
      exact: true,
    })
    .locator("..");
}

function totalApplications(counts: StatusCounts) {
  return Object.values(counts).reduce(
    (total, count) => total + count,
    0,
  );
}

function responseRate(counts: StatusCounts) {
  const total = totalApplications(counts);

  if (total === 0) {
    return 0;
  }

  return Math.round(
    (
      (counts.Interview +
        counts.Offer +
        counts.Rejected) /
      total
    ) * 100,
  );
}

async function openDashboard() {
  await page.goto("/");

  await expect(
    page.getByRole("heading", {
      name: /^Welcome back/,
      level: 1,
    }),
  ).toBeVisible();

  await expect(overview()).toBeVisible();
  await expect(recentApplications()).toBeVisible();
}

async function readExistingCounts(): Promise<StatusCounts> {
  const counts: StatusCounts = {
    Applied: 0,
    "Under Review": 0,
    Interview: 0,
    Offer: 0,
    Rejected: 0,
    Withdrawn: 0,
  };

  // Read existing records from the application listing,
  // independently of the dashboard calculations.
  for (const status of STATUSES) {
    const params = new URLSearchParams({ status });

    await page.goto(
      `/applications?${params.toString()}`,
    );

    const section = page.locator("section").filter({
      has: page.getByRole("heading", {
        name: "Matching applications",
        exact: true,
      }),
    });

    await expect(section).toBeVisible();

    const countLabel = section.getByText(
      /^\d+ applications?$/,
    );

    await expect(countLabel).toBeVisible();

    const label = await countLabel.innerText();
    const match = label.match(/^(\d+) applications?$/);

    if (!match) {
      throw new Error(
        `Unable to read application count for ${status}.`,
      );
    }

    counts[status] = Number(match[1]);
  }

  return counts;
}

async function createApplication(
  application: TestApplication,
) {
  attemptedCompanies.add(application.company);

  await openApplicationForm(page);
  await fillApplicationForm(page, application);
  await submitApplication(page);
}

async function verifyStatistics(
  counts: StatusCounts,
) {
  await expect(
    statValue("Total applications"),
  ).toHaveText(
    String(totalApplications(counts)),
  );

  await expect(
    statValue("Interviews"),
  ).toHaveText(String(counts.Interview));

  await expect(
    statValue("Awaiting response"),
  ).toHaveText(
    String(counts.Applied + counts["Under Review"]),
  );

  await expect(
    statValue("Response rate"),
  ).toHaveText(`${responseRate(counts)}%`);
}

async function verifyStatusOverview(
  counts: StatusCounts,
) {
  const total = totalApplications(counts);

  for (const status of STATUSES) {
    const count = counts[status];

    const percentage =
      total > 0
        ? Math.round((count / total) * 100)
        : 0;

    const group = statusGroup(status);

    await expect(
      group.getByText(status, { exact: true }),
    ).toBeVisible();

    await expect(
      group.getByText(String(count), {
        exact: true,
      }),
    ).toBeVisible();

    await expect(
      group.getByText(`${percentage}%`, {
        exact: true,
      }),
    ).toBeVisible();

    await expect(
      group.getByRole("progressbar"),
    ).toHaveAttribute(
      "aria-valuenow",
      String(percentage),
    );
  }

  const totalRow = overview()
    .getByText("Total applications", {
      exact: true,
    })
    .locator("..");

  await expect(
    totalRow.getByText(String(total), {
      exact: true,
    }),
  ).toBeVisible();
}

test.describe("Dashboard statistics", () => {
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

    const accountButton = page.getByRole("button", {
      name: /^Account options for /,
    });

    await expect(accountButton).toBeVisible();

    const accountLabel =
      await accountButton.getAttribute("aria-label");

    const fullName = accountLabel
      ?.replace(/^Account options for /, "")
      .trim();

    if (!fullName) {
      throw new Error(
        "Unable to determine the test account name.",
      );
    }

    expectedGreeting =
      fullName === "My Account"
        ? "Welcome back!"
        : `Welcome back, ${fullName.split(/\s+/)[0]}!`;

    baseline = await readExistingCounts();

    expectedCounts = { ...baseline };

    for (const application of applications) {
      await createApplication(application);

      expectedCounts[
        application.status as Status
      ] += 1;
    }

    await openDashboard();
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

        try {
          await openDashboard();
          await verifyStatistics(baseline);
          await verifyStatusOverview(baseline);
        } catch (error) {
          errors.push(error);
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
        "Dashboard cleanup or baseline verification failed.",
      );
    }
  });

  test.beforeEach(async () => {
    await openDashboard();
  });

  test("loads the dashboard successfully", async () => {
    await expect(page).toHaveURL(
      (url) => url.pathname === "/",
    );

    await expect(
      page.getByRole("heading", {
        name: /^Welcome back/,
        level: 1,
      }),
    ).toBeVisible();

    await expect(overview()).toBeVisible();
    await expect(recentApplications()).toBeVisible();

    await expect(
      page.getByRole("heading", {
        name: "Unable to load dashboard",
        exact: true,
      }),
    ).toHaveCount(0);
  });

  test("displays the authenticated user's name", async () => {
    await expect(
      page.getByRole("heading", {
        name: expectedGreeting,
        exact: true,
        level: 1,
      }),
    ).toBeVisible();
  });

  test("displays the correct total applications", async () => {
    await expect(
      statValue("Total applications"),
    ).toHaveText(
      String(totalApplications(expectedCounts)),
    );
  });

  test("displays the correct interview count", async () => {
    await expect(
      statValue("Interviews"),
    ).toHaveText(
      String(expectedCounts.Interview),
    );
  });

  test("displays the correct awaiting response count", async () => {
    await expect(
      statValue("Awaiting response"),
    ).toHaveText(
      String(
        expectedCounts.Applied +
          expectedCounts["Under Review"],
      ),
    );
  });

  test("calculates the correct response rate", async () => {
    await expect(
      statValue("Response rate"),
    ).toHaveText(
      `${responseRate(expectedCounts)}%`,
    );
  });

  test("displays all six application statuses", async () => {
    await expect(
      overview().getByRole("progressbar"),
    ).toHaveCount(6);

    for (const status of STATUSES) {
      await expect(
        overview().getByRole("progressbar", {
          name: `${status} applications`,
          exact: true,
        }),
      ).toBeVisible();
    }
  });

  test("displays correct status counts and percentages", async () => {
    await verifyStatusOverview(expectedCounts);
  });

  test("displays recent application information", async () => {
    const application = applications[5];

    const row = recentRows().filter({
      has: page.getByRole("link", {
        name: application.company,
        exact: true,
      }),
    });

    await expect(row).toBeVisible();

    await expect(
      row.getByText(application.jobTitle, {
        exact: true,
      }),
    ).toBeVisible();

    await expect(
      row.getByText(application.location, {
        exact: true,
      }),
    ).toBeVisible();

    await expect(
      row.getByText(application.status, {
        exact: true,
      }),
    ).toBeVisible();

    const formattedDate =
      new Intl.DateTimeFormat("en-GB", {
        day: "2-digit",
        month: "short",
        year: "numeric",
        timeZone: "UTC",
      }).format(
        new Date(application.applicationDate),
      );

    await expect(
      row.getByText(formattedDate, {
        exact: true,
      }),
    ).toBeVisible();
  });

  test("limits recent applications to five records", async () => {
    await expect(recentRows()).toHaveCount(5);

    await expect(
      recentApplications().getByRole("link", {
        name: applications[0].company,
        exact: true,
      }),
    ).toHaveCount(0);
  });

  test("orders recent applications by creation time", async () => {
    const expectedRecent = [...applications]
      .reverse()
      .slice(0, 5);

    await expect(recentRows()).toHaveCount(5);

    for (
      const [index, application]
      of expectedRecent.entries()
    ) {
      await expect(
        recentRows()
          .nth(index)
          .getByRole("link", {
            name: application.company,
            exact: true,
          }),
      ).toBeVisible();
    }
  });

  test("opens application details from the dashboard", async () => {
    const application = applications[5];

    await recentApplications()
      .getByRole("link", {
        name: application.company,
        exact: true,
      })
      .click();

    await expect(page).toHaveURL(
      /\/applications\/[0-9a-f-]+$/,
    );

    await expect(
      page.getByRole("heading", {
        name: application.company,
        exact: true,
        level: 1,
      }),
    ).toBeVisible();
  });

  test("updates statistics after application creation", async () => {
    const application = createTestData({
      status: "Interview",
    });

    try {
      await createApplication(application);

      const updatedCounts = {
        ...expectedCounts,
        Interview: expectedCounts.Interview + 1,
      };

      await openDashboard();

      await verifyStatistics(updatedCounts);
      await verifyStatusOverview(updatedCounts);

      await expect(
        recentRows()
          .first()
          .getByRole("link", {
            name: application.company,
            exact: true,
          }),
      ).toBeVisible();
    } finally {
      await cleanupApplication(
        page,
        application.company,
      );
    }
  });

  test("updates statistics after application editing", async () => {
    const application = createTestData({
      status: "Applied",
    });

    try {
      await createApplication(application);

      const row = await findApplication(
        page,
        application.company,
      );

      await expect(row).toBeVisible();

      await row.getByRole("link", {
        name: `Edit application for ${application.company}`,
        exact: true,
      }).click();

      const form = page.locator("form").filter({
        has: page.getByRole("button", {
          name: "Save changes",
          exact: true,
        }),
      });

      await form.locator("#status")
        .selectOption("Offer");

      await form.getByRole("button", {
        name: "Save changes",
        exact: true,
      }).click();

      await expect(
        page.getByText(
          "Application updated successfully!",
          { exact: true },
        ),
      ).toBeVisible();

      const updatedCounts = {
        ...expectedCounts,
        Offer: expectedCounts.Offer + 1,
      };

      await openDashboard();

      await verifyStatistics(updatedCounts);
      await verifyStatusOverview(updatedCounts);
    } finally {
      await cleanupApplication(
        page,
        application.company,
      );
    }
  });

  test("updates statistics after application deletion", async () => {
    const application = createTestData({
      status: "Under Review",
    });

    try {
      await createApplication(application);

      const updatedCounts = {
        ...expectedCounts,
        "Under Review":
          expectedCounts["Under Review"] + 1,
      };

      await openDashboard();
      await verifyStatistics(updatedCounts);

      await cleanupApplication(
        page,
        application.company,
      );

      await openDashboard();

      await verifyStatistics(expectedCounts);
      await verifyStatusOverview(expectedCounts);

      await expect(
        recentApplications().getByRole("link", {
          name: application.company,
          exact: true,
        }),
      ).toHaveCount(0);
    } finally {
      await cleanupApplication(
        page,
        application.company,
      );
    }
  });

  test("preserves correct statistics after refresh", async () => {
    await verifyStatistics(expectedCounts);

    await page.reload();

    await expect(overview()).toBeVisible();

    await verifyStatistics(expectedCounts);
    await verifyStatusOverview(expectedCounts);

    await expect(recentRows()).toHaveCount(5);
  });
});
