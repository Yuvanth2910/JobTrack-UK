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

type Range = "7d" | "30d" | "90d" | "all";

type StatusCounts = Record<Status, number>;

interface AnalyticsSnapshot {
  total: number;
  counts: StatusCounts;
}

const RANGES: Range[] = [
  "7d",
  "30d",
  "90d",
  "all",
];

const rangeLabels: Record<Range, string> = {
  "7d": "Last 7 days",
  "30d": "Last 30 days",
  "90d": "Last 90 days",
  all: "All time",
};

const attemptedCompanies = new Set<string>();

let context: BrowserContext;
let page: Page;

const baseline = {} as Record<
  Range,
  AnalyticsSnapshot
>;

function dateDaysAgo(days: number): string {
  const parts = new Intl.DateTimeFormat(
    "en-GB",
    {
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      timeZone: "Europe/London",
    },
  ).formatToParts(new Date());

  const year = parts.find(
    (part) => part.type === "year",
  )?.value;

  const month = parts.find(
    (part) => part.type === "month",
  )?.value;

  const day = parts.find(
    (part) => part.type === "day",
  )?.value;

  const date = new Date(
    `${year}-${month}-${day}T00:00:00Z`,
  );

  date.setUTCDate(date.getUTCDate() - days);

  return date.toISOString().slice(0, 10);
}

const fixtures = [
  {
    daysAgo: 0,
    status: "Applied",
    jobType: "Full-time",
  },
  {
    daysAgo: 3,
    status: "Interview",
    jobType: "Internship",
  },
  {
    daysAgo: 6,
    status: "Offer",
    jobType: "Placement",
  },
  {
    daysAgo: 15,
    status: "Rejected",
    jobType: "Contract",
  },
  {
    daysAgo: 45,
    status: "Under Review",
    jobType: "Part-time",
  },
  {
    daysAgo: 100,
    status: "Withdrawn",
    jobType: "Full-time",
  },
] as const;

const applications = fixtures.map(
  (fixture, index) =>
    createTestData({
      jobTitle: `Analytics Test Engineer ${index + 1}`,
      applicationDate: dateDaysAgo(fixture.daysAgo),
      status: fixture.status,
      jobType: fixture.jobType,
    }),
);

function analyticsUrl(range: Range = "all") {
  return range === "all"
    ? "/analytics"
    : `/analytics?range=${range}`;
}

function summary(target: Page = page) {
  return target.getByRole("region", {
    name: "Analytics summary",
    exact: true,
  });
}

function statValue(
  title: string,
  target: Page = page,
) {
  return summary(target)
    .getByText(title, { exact: true })
    .locator("../..")
    .getByRole("heading", { level: 3 });
}

function statusDistribution(target: Page = page) {
  return target.getByRole("region", {
    name: "Status distribution",
    exact: true,
  });
}

function statusRow(
  status: Status,
  target: Page = page,
) {
  return statusDistribution(target)
    .getByRole("listitem")
    .filter({
      has: target.getByText(status, {
        exact: true,
      }),
    });
}

function dateFilters(target: Page = page) {
  return target.getByRole("region", {
    name: "Analytics date filters",
    exact: true,
  });
}

function rangeButton(
  range: Range,
  target: Page = page,
) {
  return dateFilters(target).getByRole("button", {
    name: rangeLabels[range],
    exact: true,
  });
}

function percentage(count: number, total: number) {
  return total === 0
    ? "0.0%"
    : `${(Math.round(
        (count / total) * 1000,
      ) / 10).toFixed(1)}%`;
}

function formatNumber(value: number) {
  return new Intl.NumberFormat("en-GB")
    .format(value);
}

async function waitForAnalytics(
  target: Page = page,
) {
  await expect(
    target.getByRole("heading", {
      name: "Application Analytics",
      exact: true,
      level: 1,
    }),
  ).toBeVisible();

  await expect(summary(target)).toBeVisible();

  await expect(
    statusDistribution(target),
  ).toBeVisible();
}

async function openAnalytics(
  range: Range = "all",
  target: Page = page,
) {
  await target.goto(analyticsUrl(range));

  await waitForAnalytics(target);

  await expect(
    rangeButton(range, target),
  ).toHaveAttribute("aria-pressed", "true");
}

async function selectRange(range: Range) {
  await rangeButton(range).click();

  await expect(page).toHaveURL(
    (url) =>
      url.pathname === "/analytics" &&
      url.searchParams.get("range") ===
        (range === "all" ? null : range),
  );

  await expect(
    rangeButton(range),
  ).toHaveAttribute("aria-pressed", "true");

  await expect(dateFilters()).toHaveAttribute(
    "aria-busy",
    "false",
  );

  await waitForAnalytics();
}

async function readSnapshot(
  target: Page = page,
): Promise<AnalyticsSnapshot> {
  await waitForAnalytics(target);

  const total = Number(
    (
      await statValue(
        "Total applications",
        target,
      ).innerText()
    ).replace(/,/g, ""),
  );

  const counts = {} as StatusCounts;

  for (const status of STATUSES) {
    const row = statusRow(status, target);

    await expect(row).toBeVisible();

    const count = await row
      .locator("span")
      .filter({ hasText: /^\d+$/ })
      .innerText();

    counts[status] = Number(count);
  }

  expect(Number.isFinite(total)).toBe(true);

  expect(
    Object.values(counts).reduce(
      (sum, count) => sum + count,
      0,
    ),
  ).toBe(total);

  return { total, counts };
}

function expectedSnapshot(
  range: Range,
): AnalyticsSnapshot {
  const counts = {
    ...baseline[range].counts,
  };

  let total = baseline[range].total;

  const days =
    range === "all"
      ? Infinity
      : Number(range.replace("d", ""));

  for (const fixture of fixtures) {
    if (fixture.daysAgo < days) {
      counts[fixture.status] += 1;
      total += 1;
    }
  }

  return { total, counts };
}

async function verifyStatistics(
  snapshot: AnalyticsSnapshot,
  target: Page = page,
) {
  const { total, counts } = snapshot;

  await expect(
    statValue("Total applications", target),
  ).toHaveText(formatNumber(total));

  await expect(
    statValue("Response rate", target),
  ).toHaveText(
    percentage(
      counts.Interview +
        counts.Offer +
        counts.Rejected,
      total,
    ),
  );

  await expect(
    statValue("Interview rate", target),
  ).toHaveText(
    percentage(counts.Interview, total),
  );

  await expect(
    statValue("Offer rate", target),
  ).toHaveText(
    percentage(counts.Offer, total),
  );
}

async function verifyStatusCounts(
  snapshot: AnalyticsSnapshot,
  target: Page = page,
) {
  for (const status of STATUSES) {
    const row = statusRow(status, target);

    await expect(
      row.getByText(
        String(snapshot.counts[status]),
        { exact: true },
      ),
    ).toBeVisible();

    await expect(
      row.getByText(
        percentage(
          snapshot.counts[status],
          snapshot.total,
        ),
        { exact: true },
      ),
    ).toBeVisible();
  }
}

async function createApplication(
  application: TestApplication,
  target: Page = page,
) {
  attemptedCompanies.add(application.company);

  await openApplicationForm(target);

  await fillApplicationForm(
    target,
    application,
  );

  await submitApplication(target);
}

function addStatus(
  snapshot: AnalyticsSnapshot,
  status: Status,
): AnalyticsSnapshot {
  return {
    total: snapshot.total + 1,
    counts: {
      ...snapshot.counts,
      [status]: snapshot.counts[status] + 1,
    },
  };
}

async function verifyNoOverflow() {
  const dimensions = await page.evaluate(() => ({
    width: document.documentElement.clientWidth,
    scrollWidth:
      document.documentElement.scrollWidth,
  }));

  expect(dimensions.scrollWidth)
    .toBeLessThanOrEqual(dimensions.width + 1);
}

test.describe("Analytics functionality", () => {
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

    for (const range of RANGES) {
      await openAnalytics(range);

      baseline[range] = await readSnapshot();
    }

    for (const application of applications) {
      await createApplication(application);
    }

    await openAnalytics();
  });

  test.afterAll(async ({}, testInfo) => {
    testInfo.setTimeout(180000);

    const errors: unknown[] = [];

    try {
      if (page && !page.isClosed()) {
        await page.setViewportSize({
          width: 1440,
          height: 900,
        });

        for (const company of attemptedCompanies) {
          try {
            await cleanupApplication(
              page,
              company,
            );
          } catch (error) {
            errors.push(error);
          }
        }

        if (baseline.all) {
          try {
            await openAnalytics();

            await verifyStatistics(baseline.all);

            await verifyStatusCounts(baseline.all);
          } catch (error) {
            errors.push(error);
          }
        }
      } else if (attemptedCompanies.size > 0) {
        errors.push(
          new Error("Analytics cleanup page unavailable."),
        );
      }
    } finally {
      await context?.close();
    }

    if (errors.length > 0) {
      throw new AggregateError(
        errors,
        "Analytics cleanup or baseline verification failed.",
      );
    }
  });

  test.beforeEach(async () => {
    await page.setViewportSize({
      width: 1440,
      height: 900,
    });

    await openAnalytics();
  });

  test("protects the unauthenticated analytics route", async ({
    browser,
  }) => {
    const anonymousContext =
      await browser.newContext();

    try {
      const anonymousPage =
        await anonymousContext.newPage();

      await anonymousPage.goto("/analytics");

      await expect(anonymousPage).toHaveURL(
        (url) => url.pathname === "/login",
      );

      await expect(
        summary(anonymousPage),
      ).toHaveCount(0);
    } finally {
      await anonymousContext.close();
    }
  });

  test("opens analytics from the sidebar", async () => {
    await page.goto("/");

    await page.getByRole("navigation", {
      name: "Main navigation",
      exact: true,
    }).getByRole("link", {
      name: "Analytics",
      exact: true,
    }).click();

    await expect(page).toHaveURL(
      (url) => url.pathname === "/analytics",
    );

    await waitForAnalytics();
  });

  test("displays the heading and summary cards", async () => {
    await expect(
      summary().getByRole("heading", {
        level: 3,
      }),
    ).toHaveCount(4);

    for (const title of [
      "Total applications",
      "Response rate",
      "Interview rate",
      "Offer rate",
    ]) {
      await expect(
        statValue(title),
      ).toBeVisible();
    }
  });

  test("displays the correct application total", async () => {
    await expect(
      statValue("Total applications"),
    ).toHaveText(
      formatNumber(
        expectedSnapshot("all").total,
      ),
    );
  });

  test("displays the correct response rate", async () => {
    const { total, counts } =
      expectedSnapshot("all");

    await expect(
      statValue("Response rate"),
    ).toHaveText(
      percentage(
        counts.Interview +
          counts.Offer +
          counts.Rejected,
        total,
      ),
    );
  });

  test("displays correct interview and offer rates", async () => {
    const { total, counts } =
      expectedSnapshot("all");

    await expect(
      statValue("Interview rate"),
    ).toHaveText(
      percentage(counts.Interview, total),
    );

    await expect(
      statValue("Offer rate"),
    ).toHaveText(
      percentage(counts.Offer, total),
    );
  });

  test("displays monthly application activity", async () => {
    const activity = page.getByRole("region", {
      name: "Application activity",
      exact: true,
    });

    await expect(activity).toBeVisible();

    const months = activity.getByRole("region", {
      name: "Monthly application activity chart",
      exact: true,
    }).getByRole("listitem");

    expect(await months.count())
      .toBeGreaterThan(0);

    const labels = await months
      .locator(".sr-only")
      .allTextContents();

    const total = labels.reduce(
      (sum, label) => {
        const match = label.match(
          /:\s*(\d+) applications/,
        );

        expect(match).not.toBeNull();

        return sum + Number(match?.[1]);
      },
      0,
    );

    expect(total).toBe(
      expectedSnapshot("all").total,
    );
  });

  test("displays correct status distribution", async () => {
    await expect(
      statusDistribution().getByRole("listitem"),
    ).toHaveCount(6);

    await verifyStatusCounts(
      expectedSnapshot("all"),
    );
  });

  test("displays employment breakdown", async () => {
    const employment = page.getByRole("region", {
      name: "Employment type breakdown",
      exact: true,
    });

    await expect(employment).toBeVisible();

    const rows = employment.getByRole("listitem");

    await expect(rows).toHaveCount(6);

    const counts = await rows
      .locator("span")
      .filter({ hasText: /^\d+$/ })
      .allTextContents();

    expect(
      counts.reduce(
        (sum, count) => sum + Number(count),
        0,
      ),
    ).toBe(expectedSnapshot("all").total);

    for (const type of [
      "Full-time",
      "Part-time",
      "Internship",
      "Contract",
      "Placement",
      "Not specified",
    ]) {
      await expect(
        employment.getByText(type, {
          exact: true,
        }),
      ).toBeVisible();
    }
  });

  test("displays up to five ranked companies", async () => {
    const companies = page.getByRole("region", {
      name: "Top companies",
      exact: true,
    });

    await expect(companies).toBeVisible();

    const rows = companies.getByRole("listitem");

    await expect(rows).toHaveCount(5);

    const counts = await rows
      .locator("div.shrink-0.text-right > p")
      .filter({ hasText: /^\d+$/ })
      .allTextContents();

    const numbers = counts.map(Number);

    expect(numbers).toHaveLength(5);

    expect(numbers).toEqual(
      [...numbers].sort((a, b) => b - a),
    );
  });

  test("filters the last seven days", async () => {
    await selectRange("7d");

    await verifyStatistics(
      expectedSnapshot("7d"),
    );

    await verifyStatusCounts(
      expectedSnapshot("7d"),
    );
  });

  test("filters the last thirty days", async () => {
    await selectRange("30d");

    await verifyStatistics(
      expectedSnapshot("30d"),
    );

    await verifyStatusCounts(
      expectedSnapshot("30d"),
    );
  });

  test("filters the last ninety days", async () => {
    await selectRange("90d");

    await verifyStatistics(
      expectedSnapshot("90d"),
    );

    await verifyStatusCounts(
      expectedSnapshot("90d"),
    );
  });

  test("returns to all-time analytics", async () => {
    await selectRange("7d");
    await selectRange("all");

    await verifyStatistics(
      expectedSnapshot("all"),
    );
  });

  test("falls back safely for an invalid date range", async () => {
    await page.goto("/analytics?range=invalid");

    await waitForAnalytics();

    await expect(
      rangeButton("all"),
    ).toHaveAttribute("aria-pressed", "true");

    await verifyStatistics(
      expectedSnapshot("all"),
    );
  });

  test("preserves the selected range after refresh", async () => {
    await selectRange("30d");

    await page.reload();

    await waitForAnalytics();

    await expect(
      rangeButton("30d"),
    ).toHaveAttribute("aria-pressed", "true");

    await verifyStatistics(
      expectedSnapshot("30d"),
    );
  });

  test("supports browser back and forward navigation", async () => {
    await selectRange("7d");
    await selectRange("90d");

    await page.goBack();

    await expect(
      rangeButton("7d"),
    ).toHaveAttribute("aria-pressed", "true");

    await verifyStatistics(
      expectedSnapshot("7d"),
    );

    await page.goForward();

    await expect(
      rangeButton("90d"),
    ).toHaveAttribute("aria-pressed", "true");

    await verifyStatistics(
      expectedSnapshot("90d"),
    );
  });

  test("handles repeated date range parameters", async () => {
    await page.goto(
      "/analytics?range=7d&range=90d",
    );

    await waitForAnalytics();

    await expect(
      rangeButton("7d"),
    ).toHaveAttribute("aria-pressed", "true");

    await verifyStatistics(
      expectedSnapshot("7d"),
    );
  });

  test("updates analytics after application creation", async () => {
    const application = createTestData({
      status: "Interview",
      applicationDate: dateDaysAgo(0),
    });

    try {
      await createApplication(application);

      await openAnalytics();

      const expected = addStatus(
        expectedSnapshot("all"),
        "Interview",
      );

      await verifyStatistics(expected);
      await verifyStatusCounts(expected);
    } finally {
      await cleanupApplication(
        page,
        application.company,
      );
    }
  });

  test("updates analytics after a status change", async () => {
    const application = createTestData({
      status: "Applied",
      applicationDate: dateDaysAgo(0),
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

      await openAnalytics();

      const expected = addStatus(
        expectedSnapshot("all"),
        "Offer",
      );

      await verifyStatistics(expected);
      await verifyStatusCounts(expected);
    } finally {
      await cleanupApplication(
        page,
        application.company,
      );
    }
  });

  test("updates analytics after application deletion", async () => {
    const application = createTestData({
      status: "Under Review",
      applicationDate: dateDaysAgo(0),
    });

    try {
      await createApplication(application);

      await openAnalytics();

      await verifyStatistics(
        addStatus(
          expectedSnapshot("all"),
          "Under Review",
        ),
      );

      await cleanupApplication(
        page,
        application.company,
      );

      await openAnalytics();

      await verifyStatistics(
        expectedSnapshot("all"),
      );

      await verifyStatusCounts(
        expectedSnapshot("all"),
      );
    } finally {
      await cleanupApplication(
        page,
        application.company,
      );
    }
  });

  test("isolates analytics between user accounts", async ({
    browser,
  }) => {
    const secondaryContext =
      await browser.newContext();

    const application = createTestData({
      status: "Offer",
      applicationDate: dateDaysAgo(0),
    });

    let creationAttempted = false;

    try {
      const secondaryPage =
        await secondaryContext.newPage();

      await login(secondaryPage, "secondary");

      await openAnalytics("all", secondaryPage);

      const secondaryBaseline =
        await readSnapshot(secondaryPage);

      creationAttempted = true;

      await openApplicationForm(secondaryPage);

      await fillApplicationForm(
        secondaryPage,
        application,
      );

      await submitApplication(secondaryPage);

      await openAnalytics("all", secondaryPage);

      await verifyStatistics(
        addStatus(secondaryBaseline, "Offer"),
        secondaryPage,
      );

      await openAnalytics();

      await verifyStatistics(
        expectedSnapshot("all"),
      );

      await verifyStatusCounts(
        expectedSnapshot("all"),
      );
    } finally {
      try {
        if (creationAttempted) {
          const secondaryPage =
            secondaryContext.pages()[0];

          await cleanupApplication(
            secondaryPage,
            application.company,
          );
        }
      } finally {
        await secondaryContext.close();
      }
    }
  });

  test("supports a 390px mobile viewport", async () => {
    await page.setViewportSize({
      width: 390,
      height: 844,
    });

    await waitForAnalytics();

    await verifyNoOverflow();

    await selectRange("7d");

    await verifyStatistics(
      expectedSnapshot("7d"),
    );

    await verifyNoOverflow();
  });

  test("supports a 320px mobile viewport", async () => {
    await page.setViewportSize({
      width: 320,
      height: 720,
    });

    await waitForAnalytics();

    await verifyNoOverflow();

    await selectRange("30d");

    await verifyStatistics(
      expectedSnapshot("30d"),
    );

    await verifyNoOverflow();
  });

  test("supports dark mode", async () => {
    const html = page.locator("html");

    const originallyDark =
      (await html.getAttribute("class"))
        ?.split(/\s+/)
        .includes("dark") ?? false;

    try {
      if (!originallyDark) {
        await page.getByRole("button", {
          name: "Switch to dark mode",
          exact: true,
        }).click();
      }

      await expect(html).toHaveClass(/\bdark\b/);

      await verifyStatistics(
        expectedSnapshot("all"),
      );

      await selectRange("7d");

      await verifyStatistics(
        expectedSnapshot("7d"),
      );

      await expect(html).toHaveClass(/\bdark\b/);
    } finally {
      if (!originallyDark) {
        await page.getByRole("button", {
          name: "Switch to light mode",
          exact: true,
        }).click();
      }
    }
  });
});
