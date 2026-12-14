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

  date.setUTCDate(
    date.getUTCDate() - days,
  );

  return date.toISOString().slice(0, 10);
}

const fixtures = {
  followUp: createTestData({
    status: "Applied",
    applicationDate: dateDaysAgo(7),
  }),

  underReview: createTestData({
    status: "Under Review",
    applicationDate: dateDaysAgo(10),
  }),

  interview: createTestData({
    status: "Interview",
    applicationDate: dateDaysAgo(0),
  }),

  offer: createTestData({
    status: "Offer",
    applicationDate: dateDaysAgo(0),
  }),

  recent: createTestData({
    status: "Applied",
    applicationDate: dateDaysAgo(6),
  }),

  rejected: createTestData({
    status: "Rejected",
    applicationDate: dateDaysAgo(20),
  }),

  withdrawn: createTestData({
    status: "Withdrawn",
    applicationDate: dateDaysAgo(20),
  }),
};

const attemptedCompanies = new Set<string>();

let setupContext: BrowserContext;
let setupPage: Page;

function bell(page: Page) {
  return page.getByRole("button", {
    name: /^Notifications(?:, \d+ unread)?$/,
  });
}

function panel(page: Page) {
  return page.getByRole("region", {
    name: "Notifications panel",
    exact: true,
  });
}

function notificationList(page: Page) {
  return panel(page).getByRole("list", {
    name: "Application notifications",
    exact: true,
  });
}

function notificationRow(
  page: Page,
  company: string,
) {
  return notificationList(page)
    .getByRole("listitem")
    .filter({
      has: page.getByRole("link", {
        name: `View application for ${company}`,
        exact: true,
      }),
    });
}

function markAsReadButton(
  page: Page,
  company: string,
) {
  return notificationRow(page, company)
    .getByRole("button", {
      name: `Mark notification for ${company} as read`,
      exact: true,
    });
}

function markAllButton(page: Page) {
  return panel(page).getByRole("button", {
    name: "Mark all as read",
    exact: true,
  });
}

async function openNotifications(page: Page) {
  await expect(bell(page)).toBeVisible();

  if (
    await bell(page).getAttribute(
      "aria-expanded",
    ) !== "true"
  ) {
    await bell(page).click();
  }

  await expect(panel(page)).toBeVisible();

  await expect(bell(page)).toHaveAttribute(
    "aria-expanded",
    "true",
  );

  await expect(
    panel(page).getByText(
      "Unable to load notifications",
      { exact: true },
    ),
  ).toHaveCount(0);
}

async function readUnreadCount(
  page: Page,
): Promise<number> {
  const label = await panel(page)
    .getByText(/^\d+ unread$/)
    .innerText();

  const match = label.match(
    /^(\d+) unread$/,
  );

  if (!match) {
    throw new Error(
      "Unable to determine unread count.",
    );
  }

  return Number(match[1]);
}

async function verifyUnreadCount(
  page: Page,
  count: number,
) {
  await expect(
    panel(page).getByText(
      `${count} unread`,
      { exact: true },
    ),
  ).toBeVisible();

  await expect(bell(page)).toHaveAttribute(
    "aria-label",
    count > 0
      ? `Notifications, ${count} unread`
      : "Notifications",
  );
}

async function createApplication(
  page: Page,
  application: TestApplication,
) {
  attemptedCompanies.add(
    application.company,
  );

  await openApplicationForm(page);

  await fillApplicationForm(
    page,
    application,
  );

  await submitApplication(page);
}

async function openDashboard(page: Page) {
  await page.goto("/");

  await expect(
    page.getByRole("heading", {
      name: /^Welcome back/,
      level: 1,
    }),
  ).toBeVisible();

  await expect(bell(page)).toBeVisible();
}

async function verifyNoOverflow(page: Page) {
  const dimensions = await page.evaluate(
    () => ({
      width:
        document.documentElement.clientWidth,
      scrollWidth:
        document.documentElement.scrollWidth,
    }),
  );

  expect(
    dimensions.scrollWidth,
  ).toBeLessThanOrEqual(
    dimensions.width + 1,
  );

  const bounds = await panel(page)
    .boundingBox();

  expect(bounds).not.toBeNull();

  if (!bounds) {
    throw new Error(
      "Notification panel is not visible.",
    );
  }

  expect(bounds.x).toBeGreaterThanOrEqual(0);

  expect(
    bounds.x + bounds.width,
  ).toBeLessThanOrEqual(
    dimensions.width + 1,
  );
}

test.describe("Notification functionality", () => {
  test.describe.configure({
    retries: 0,
    timeout: 60000,
  });

  test.beforeAll(async ({
    browser,
  }, testInfo) => {
    testInfo.setTimeout(180000);

    setupContext = await browser.newContext();

    setupPage = await setupContext.newPage();

    await login(setupPage);

    for (const application of Object.values(
      fixtures,
    )) {
      await createApplication(
        setupPage,
        application,
      );
    }

    await openDashboard(setupPage);
    await openNotifications(setupPage);

    await expect(
      notificationRow(
        setupPage,
        fixtures.offer.company,
      ),
    ).toBeVisible();
  });

  test.afterAll(async ({}, testInfo) => {
    testInfo.setTimeout(180000);

    const errors: unknown[] = [];

    try {
      if (
        setupPage &&
        !setupPage.isClosed()
      ) {
        for (const company of attemptedCompanies) {
          try {
            await cleanupApplication(
              setupPage,
              company,
            );
          } catch (error) {
            errors.push(error);
          }
        }
      } else if (
        attemptedCompanies.size > 0
      ) {
        errors.push(
          new Error(
            "Notification cleanup page unavailable.",
          ),
        );
      }
    } finally {
      await setupContext?.close();
    }

    if (errors.length > 0) {
      throw new AggregateError(
        errors,
        "Notification fixture cleanup failed.",
      );
    }
  });

  test.beforeEach(async ({ page }) => {
    await page.setViewportSize({
      width: 1440,
      height: 900,
    });

    await login(page);
  });

  test("displays the notification bell", async ({
    page,
  }) => {
    await expect(bell(page)).toBeVisible();

    await expect(bell(page)).toHaveAttribute(
      "aria-expanded",
      "false",
    );

    await expect(panel(page)).toHaveCount(0);
  });

  test("opens the notification panel", async ({
    page,
  }) => {
    await openNotifications(page);

    await expect(
      panel(page).getByRole("heading", {
        name: "Notifications",
        exact: true,
      }),
    ).toBeVisible();

    await expect(
      notificationList(page),
    ).toBeVisible();
  });

  test("displays the correct unread count", async ({
    page,
  }) => {
    await openNotifications(page);

    const total = await notificationList(page)
      .getByRole("listitem")
      .count();

    expect(total).toBeGreaterThanOrEqual(4);

    await verifyUnreadCount(page, total);
  });

  test("generates a reminder at exactly seven days", async ({
    page,
  }) => {
    await openNotifications(page);

    const row = notificationRow(
      page,
      fixtures.followUp.company,
    );

    await expect(row).toBeVisible();

    await expect(
      row.getByRole("heading", {
        name: "Follow-up reminder",
        exact: true,
      }),
    ).toBeVisible();

    await expect(
      row.getByText(
        /awaiting a response for 7 days/,
      ),
    ).toBeVisible();
  });

  test("generates reminders for Under Review applications", async ({
    page,
  }) => {
    await openNotifications(page);

    const row = notificationRow(
      page,
      fixtures.underReview.company,
    );

    await expect(row).toBeVisible();

    await expect(
      row.getByRole("heading", {
        name: "Follow-up reminder",
        exact: true,
      }),
    ).toBeVisible();
  });

  test("generates interview notifications", async ({
    page,
  }) => {
    await openNotifications(page);

    const row = notificationRow(
      page,
      fixtures.interview.company,
    );

    await expect(row).toBeVisible();

    await expect(
      row.getByRole("heading", {
        name: "Interview stage",
        exact: true,
      }),
    ).toBeVisible();
  });

  test("generates offer notifications", async ({
    page,
  }) => {
    await openNotifications(page);

    const row = notificationRow(
      page,
      fixtures.offer.company,
    );

    await expect(row).toBeVisible();

    await expect(
      row.getByRole("heading", {
        name: "Job offer",
        exact: true,
      }),
    ).toBeVisible();
  });

  test("excludes applications younger than seven days", async ({
    page,
  }) => {
    await openNotifications(page);

    await expect(
      notificationRow(
        page,
        fixtures.recent.company,
      ),
    ).toHaveCount(0);
  });

  test("excludes rejected applications", async ({
    page,
  }) => {
    await openNotifications(page);

    await expect(
      notificationRow(
        page,
        fixtures.rejected.company,
      ),
    ).toHaveCount(0);
  });

  test("excludes withdrawn applications", async ({
    page,
  }) => {
    await openNotifications(page);

    await expect(
      notificationRow(
        page,
        fixtures.withdrawn.company,
      ),
    ).toHaveCount(0);
  });

  test("orders notifications by priority", async ({
    page,
  }) => {
    await openNotifications(page);

    const titles = await notificationList(page)
      .getByRole("heading", {
        level: 3,
      })
      .allTextContents();

    const priorities: Record<string, number> = {
      "Job offer": 0,
      "Interview stage": 1,
      "Follow-up reminder": 2,
    };

    const values = titles.map(
      (title) => priorities[title.trim()],
    );

    expect(values).toContain(0);
    expect(values).toContain(1);
    expect(values).toContain(2);

    expect(values).toEqual(
      [...values].sort(
        (first, second) => first - second,
      ),
    );
  });

  test("marks an individual notification as read", async ({
    page,
  }) => {
    await openNotifications(page);

    const before = await readUnreadCount(page);

    await markAsReadButton(
      page,
      fixtures.offer.company,
    ).click();

    await verifyUnreadCount(
      page,
      before - 1,
    );

    await expect(
      markAsReadButton(
        page,
        fixtures.offer.company,
      ),
    ).toHaveCount(0);

    await expect(
      notificationRow(
        page,
        fixtures.offer.company,
      ).getByText("Read", {
        exact: true,
      }),
    ).toHaveCount(1);
  });

  test("marks all notifications as read", async ({
    page,
  }) => {
    await openNotifications(page);

    await markAllButton(page).click();

    await verifyUnreadCount(page, 0);

    await expect(
      markAllButton(page),
    ).toBeDisabled();

    await expect(
      notificationList(page).getByRole(
        "button",
        {
          name: /^Mark notification for /,
        },
      ),
    ).toHaveCount(0);
  });

  test("persists individual read states after refresh", async ({
    page,
  }) => {
    await openNotifications(page);

    const before = await readUnreadCount(page);

    await markAsReadButton(
      page,
      fixtures.interview.company,
    ).click();

    await verifyUnreadCount(
      page,
      before - 1,
    );

    await page.reload();

    await openNotifications(page);

    await verifyUnreadCount(
      page,
      before - 1,
    );

    await expect(
      markAsReadButton(
        page,
        fixtures.interview.company,
      ),
    ).toHaveCount(0);
  });

  test("persists mark-all state after refresh", async ({
    page,
  }) => {
    await openNotifications(page);

    await markAllButton(page).click();

    await verifyUnreadCount(page, 0);

    await page.reload();

    await openNotifications(page);

    await verifyUnreadCount(page, 0);

    await expect(
      markAllButton(page),
    ).toBeDisabled();
  });

  test("opens the correct application and marks its notification as read", async ({
    page,
  }) => {
    await openNotifications(page);

    const company = fixtures.offer.company;

    await notificationRow(page, company)
      .getByRole("link", {
        name: `View application for ${company}`,
        exact: true,
      })
      .click();

    await expect(page).toHaveURL(
      /\/applications\/[0-9a-f-]+$/,
    );

    await expect(
      page.getByRole("heading", {
        name: company,
        exact: true,
        level: 1,
      }),
    ).toBeVisible();

    await expect(panel(page)).toHaveCount(0);

    await openDashboard(page);

    await openNotifications(page);

    await expect(
      markAsReadButton(page, company),
    ).toHaveCount(0);
  });

  test("closes with the close button and restores focus", async ({
    page,
  }) => {
    await openNotifications(page);

    await panel(page).getByRole("button", {
      name: "Close notifications",
      exact: true,
    }).click();

    await expect(panel(page)).toHaveCount(0);

    await expect(bell(page)).toBeFocused();

    await expect(bell(page)).toHaveAttribute(
      "aria-expanded",
      "false",
    );
  });

  test("closes with Escape and restores focus", async ({
    page,
  }) => {
    await openNotifications(page);

    await page.keyboard.press("Escape");

    await expect(panel(page)).toHaveCount(0);

    await expect(bell(page)).toBeFocused();
  });

  test("closes when clicking outside", async ({
    page,
  }) => {
    await openNotifications(page);

    await page.getByRole("heading", {
      name: /^Welcome back/,
      level: 1,
    }).click();

    await expect(panel(page)).toHaveCount(0);
  });

  test("supports keyboard activation", async ({
    page,
  }) => {
    await bell(page).focus();

    await page.keyboard.press("Enter");

    await expect(panel(page)).toBeVisible();

    await expect(
      panel(page).getByRole("button", {
        name: "Close notifications",
        exact: true,
      }),
    ).toBeFocused();

    await page.keyboard.press("Escape");

    await expect(bell(page)).toBeFocused();
  });

  test("updates notifications after application creation", async ({
    page,
  }) => {
    const application = createTestData({
      status: "Offer",
      applicationDate: dateDaysAgo(0),
    });

    try {
      await createApplication(
        page,
        application,
      );

      await openDashboard(page);

      await openNotifications(page);

      await expect(
        notificationRow(
          page,
          application.company,
        ),
      ).toBeVisible();
    } finally {
      await cleanupApplication(
        page,
        application.company,
      );
    }
  });

  test("updates notifications after application status changes", async ({
    page,
  }) => {
    const application = createTestData({
      status: "Applied",
      applicationDate: dateDaysAgo(0),
    });

    try {
      await createApplication(
        page,
        application,
      );

      await openDashboard(page);
      await openNotifications(page);

      await expect(
        notificationRow(
          page,
          application.company,
        ),
      ).toHaveCount(0);

      const row = await findApplication(
        page,
        application.company,
      );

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
        .selectOption("Interview");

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

      await openDashboard(page);

      await openNotifications(page);

      await expect(
        notificationRow(
          page,
          application.company,
        ).getByRole("heading", {
          name: "Interview stage",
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

  test("removes notifications after application deletion", async ({
    page,
  }) => {
    const application = createTestData({
      status: "Offer",
      applicationDate: dateDaysAgo(0),
    });

    try {
      await createApplication(
        page,
        application,
      );

      await openDashboard(page);

      await openNotifications(page);

      await expect(
        notificationRow(
          page,
          application.company,
        ),
      ).toBeVisible();

      await cleanupApplication(
        page,
        application.company,
      );

      await openDashboard(page);

      await openNotifications(page);

      await expect(
        notificationRow(
          page,
          application.company,
        ),
      ).toHaveCount(0);
    } finally {
      await cleanupApplication(
        page,
        application.company,
      );
    }
  });

  test("isolates notifications between authenticated accounts", async ({
    page,
    browser,
  }) => {
    const secondaryContext =
      await browser.newContext();

    const secondaryPage =
      await secondaryContext.newPage();

    const application = createTestData({
      status: "Offer",
      applicationDate: dateDaysAgo(0),
    });

    let attempted = false;

    try {
      await login(
        secondaryPage,
        "secondary",
      );

      attempted = true;

      await openApplicationForm(
        secondaryPage,
      );

      await fillApplicationForm(
        secondaryPage,
        application,
      );

      await submitApplication(
        secondaryPage,
      );

      await openDashboard(secondaryPage);

      await openNotifications(
        secondaryPage,
      );

      await expect(
        notificationRow(
          secondaryPage,
          application.company,
        ),
      ).toBeVisible();

      for (const fixture of Object.values(
        fixtures,
      )) {
        await expect(
          notificationRow(
            secondaryPage,
            fixture.company,
          ),
        ).toHaveCount(0);
      }

      await openDashboard(page);

      await openNotifications(page);

      await expect(
        notificationRow(
          page,
          application.company,
        ),
      ).toHaveCount(0);
    } finally {
      try {
        if (attempted) {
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

  test("supports a 390px mobile viewport", async ({
    page,
  }) => {
    await page.setViewportSize({
      width: 390,
      height: 844,
    });

    await openNotifications(page);

    await verifyNoOverflow(page);

    await expect(
      notificationRow(
        page,
        fixtures.offer.company,
      ),
    ).toBeVisible();
  });

  test("supports a 320px mobile viewport", async ({
    page,
  }) => {
    await page.setViewportSize({
      width: 320,
      height: 720,
    });

    await openNotifications(page);

    await verifyNoOverflow(page);
  });

  test("supports dark mode", async ({
    page,
  }) => {
    const html = page.locator("html");

    const originallyDark =
      (await html.getAttribute("class"))
        ?.split(/\s+/)
        .includes("dark") ?? false;

    if (!originallyDark) {
      await page.getByRole("button", {
        name: "Switch to dark mode",
        exact: true,
      }).click();
    }

    await expect(html).toHaveClass(
      /\bdark\b/,
    );

    await openNotifications(page);

    await expect(
      notificationRow(
        page,
        fixtures.offer.company,
      ),
    ).toBeVisible();

    await markAllButton(page).click();

    await verifyUnreadCount(page, 0);
  });
});
