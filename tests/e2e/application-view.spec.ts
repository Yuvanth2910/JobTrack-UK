import { test, expect, type Page } from "@playwright/test";
import { randomUUID } from "node:crypto";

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

async function createAndFind(
  page: Page,
  application: TestApplication,
) {
  await openApplicationForm(page);
  await fillApplicationForm(page, application);
  await submitApplication(page);

  const row = await findApplication(
    page,
    application.company,
  );

  await expect(row).toBeVisible();

  return row;
}

async function openDetails(
  page: Page,
  application: TestApplication,
): Promise<void> {
  const row = await createAndFind(page, application);

  await row
    .getByRole("link", {
      name: application.company,
      exact: true,
    })
    .click();

  await expect(
    page.getByRole("heading", {
      name: application.company,
      exact: true,
    }),
  ).toBeVisible();
}

function applicationHeader(
  page: Page,
  company: string,
) {
  return page.locator("section").filter({
    has: page.getByRole("heading", {
      name: company,
      exact: true,
    }),
  });
}

function informationValue(
  page: Page,
  label: string,
) {
  return page
    .locator("dt")
    .filter({
      hasText: new RegExp(`^${label}$`),
    })
    .locator("xpath=following-sibling::dd");
}

test.describe("Application details", () => {
  test.describe.configure({
    retries: 0,
    timeout: 60000,
  });

  test.beforeEach(async ({ page }) => {
    await login(page);
  });

  test("opens details using the company link", async ({
    page,
  }) => {
    const application = createTestData();

    try {
      await openDetails(page, application);

      await expect(page).toHaveURL(
        /\/applications\/[0-9a-f-]{36}\/?$/i,
      );

      await expect(
        page.getByRole("heading", {
          name: "Application information",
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

  test("opens details using the View button", async ({
    page,
  }) => {
    const application = createTestData();

    try {
      const row = await createAndFind(
        page,
        application,
      );

      await row
        .getByRole("link", {
          name: `View application for ${application.company}`,
          exact: true,
        })
        .click();

      await expect(
        page.getByRole("heading", {
          name: application.company,
          exact: true,
        }),
      ).toBeVisible();

      await expect(page).toHaveURL(
        /\/applications\/[0-9a-f-]{36}\/?$/i,
      );
    } finally {
      await cleanupApplication(
        page,
        application.company,
      );
    }
  });

  test("displays saved job information", async ({
    page,
  }) => {
    const application = createTestData({
      jobTitle: "Graduate AI Engineer",
      location: "London, UK",
      jobType: "Placement",
    });

    try {
      await openDetails(page, application);

      await expect(
        applicationHeader(page, application.company).getByText(application.jobTitle, {
          exact: true,
        }),
      ).toBeVisible();

      await expect(
        informationValue(page, "Location"),
      ).toHaveText(application.location);

      await expect(
        informationValue(page, "Employment type"),
      ).toHaveText(application.jobType);
    } finally {
      await cleanupApplication(
        page,
        application.company,
      );
    }
  });

  test("displays application date and status", async ({
    page,
  }) => {
    const application = createTestData({
      applicationDate: "2026-12-10",
      status: "Interview",
    });

    try {
      await openDetails(page, application);

      await expect(
        informationValue(page, "Application date"),
      ).toHaveText("10 Dec 2026");

      await expect(
        applicationHeader(page, application.company).getByText("Interview", {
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

  test("displays salary and a safe job posting link", async ({
    page,
  }) => {
    const application = createTestData({
      salary: "£32,000 per year",
      jobUrl: "https://example.com/careers/graduate",
    });

    try {
      await openDetails(page, application);

      await expect(
        informationValue(page, "Salary"),
      ).toHaveText(application.salary!);

      const jobLink = page.getByRole("link", {
        name: "View original job posting",
        exact: true,
      });

      await expect(jobLink).toBeVisible();

      await expect(jobLink).toHaveAttribute(
        "href",
        application.jobUrl!,
      );

      await expect(jobLink).toHaveAttribute(
        "target",
        "_blank",
      );

      await expect(jobLink).toHaveAttribute(
        "rel",
        "noopener noreferrer",
      );
    } finally {
      await cleanupApplication(
        page,
        application.company,
      );
    }
  });

  test("displays additional application notes", async ({
    page,
  }) => {
    const application = createTestData({
      notes:
        "Technical interview preparation.\nReview React and TypeScript.",
    });

    try {
      await openDetails(page, application);

      const notesSection = page
        .locator("section")
        .filter({
          has: page.getByRole("heading", {
            name: "Application notes",
            exact: true,
          }),
        });

      await expect(
        notesSection.getByText(application.notes!, {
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

  test("handles missing optional information", async ({
    page,
  }) => {
    const application = createTestData();

    try {
      await openDetails(page, application);

      await expect(
        informationValue(page, "Salary"),
      ).toHaveText("Not specified");

      await expect(
        page.getByText(
          "No valid job posting URL has been provided.",
          { exact: true },
        ),
      ).toBeVisible();

      await expect(
        page.getByText(
          "No notes have been added yet.",
          { exact: true },
        ),
      ).toBeVisible();

      await expect(
        page.getByRole("link", {
          name: "View original job posting",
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

  test("displays application controls and timestamps", async ({
    page,
  }) => {
    const application = createTestData();

    try {
      await openDetails(page, application);

      await expect(
        page.getByRole("link", {
          name: "Edit application",
          exact: true,
        }),
      ).toBeVisible();

      await expect(
        page.getByRole("button", {
          name: `Delete application for ${application.company}`,
          exact: true,
        }),
      ).toBeVisible();

      await expect(
        page.getByRole("link", {
          name: "Back to applications",
          exact: true,
        }),
      ).toHaveAttribute("href", "/applications");

      await expect(
        page.getByText(/^Created: /),
      ).toBeVisible();

      await expect(
        page.getByText(/^Last updated: /),
      ).toBeVisible();
    } finally {
      await cleanupApplication(
        page,
        application.company,
      );
    }
  });

  test("handles a nonexistent application ID", async ({
    page,
  }) => {
    await page.goto(`/applications/${randomUUID()}`);

    await expect(
      page.getByRole("heading", {
        name: "Application not found",
        exact: true,
      }),
    ).toBeVisible();

    await expect(
      page.getByText(
        "This application could not be found or is no longer available.",
        { exact: true },
      ),
    ).toBeVisible();

    await page
      .getByRole("link", {
        name: "Back to applications",
        exact: true,
      })
      .click();

    await expect(page).toHaveURL(
      /\/applications\/?$/,
    );

    await expect(
      page.getByRole("heading", {
        name: "My applications",
        exact: true,
      }),
    ).toBeVisible();
  });

  test("preserves application details after refresh", async ({
    page,
  }) => {
    const application = createTestData({
      status: "Under Review",
      salary: "£28,000 per year",
      notes: "Application persistence test.",
    });

    try {
      await openDetails(page, application);

      const detailsUrl = page.url();

      await page.reload();

      await expect(page).toHaveURL(detailsUrl);

      await expect(
        page.getByRole("heading", {
          name: application.company,
          exact: true,
        }),
      ).toBeVisible();

      await expect(
        informationValue(page, "Salary"),
      ).toHaveText(application.salary!);

      await expect(
        applicationHeader(page, application.company).getByText(
          "Under Review",
          { exact: true },
        ),
      ).toBeVisible();

      await expect(
        page.getByText(application.notes!, {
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
});
