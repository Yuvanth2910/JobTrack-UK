import { test, expect } from "@playwright/test";

import { login } from "./helpers/auth";

import {
  createTestData,
  openApplicationForm,
  fillApplicationForm,
  submitApplication,
  findApplication,
  cleanupApplication,
} from "./helpers/applications";

test.use({
  trace: "off",
  screenshot: "off",
  video: "off",
});

test.describe("Application creation", () => {
  test.describe.configure({
    retries: 0,
    timeout: 60000,
  });

  test.beforeEach(async ({ page }) => {
    await login(page);
    await openApplicationForm(page);
  });

  test("opens the add application page", async ({ page }) => {
    await expect(page).toHaveURL(
      /\/applications\/new\/?$/,
    );

    await expect(
      page.getByRole("heading", {
        name: "Add new application",
        exact: true,
      }),
    ).toBeVisible();

    await expect(
      page.getByRole("button", {
        name: "Submit application",
        exact: true,
      }),
    ).toBeVisible();
  });

  test("displays all required fields", async ({ page }) => {
    const fields = [
      "company",
      "jobTitle",
      "location",
      "jobType",
      "applicationDate",
      "status",
    ];

    for (const field of fields) {
      const input = page.locator(`#${field}`);

      await expect(input).toBeVisible();
      await expect(input).toHaveAttribute("required", "");
    }
  });

  test("displays all optional fields", async ({ page }) => {
    for (const field of ["salary", "jobUrl", "notes"]) {
      const input = page.locator(`#${field}`);

      await expect(input).toBeVisible();

      expect(
        await input.getAttribute("required"),
      ).toBeNull();
    }
  });

  test("displays all employment types", async ({ page }) => {
    const options = page.locator(
      "#jobType option:not([disabled])",
    );

    await expect(options).toHaveText([
      "Full-time",
      "Part-time",
      "Internship",
      "Contract",
      "Placement",
    ]);
  });

  test("displays all application statuses", async ({ page }) => {
    await expect(
      page.locator("#status option"),
    ).toHaveText([
      "Applied",
      "Under Review",
      "Interview",
      "Offer",
      "Rejected",
      "Withdrawn",
    ]);

    await expect(
      page.locator("#status"),
    ).toHaveValue("Applied");
  });

  test("rejects missing required fields", async ({ page }) => {
    await page
      .getByRole("button", {
        name: "Submit application",
        exact: true,
      })
      .click();

    const company = page.locator("#company");

    expect(
      await company.evaluate(
        (element: HTMLInputElement) =>
          element.validity.valueMissing,
      ),
    ).toBe(true);

    await expect(page).toHaveURL(
      /\/applications\/new\/?$/,
    );

    await expect(
      page.getByText("Application saved successfully!", {
        exact: true,
      }),
    ).toHaveCount(0);
  });

  test("rejects unsupported job URL protocols", async ({
    page,
  }) => {
    const application = createTestData({
      jobUrl: "ftp://example.com/job",
    });

    try {
      await fillApplicationForm(page, application);

      await page
        .getByRole("button", {
          name: "Submit application",
          exact: true,
        })
        .click();

      await expect(
        page.locator("#jobUrl-error"),
      ).toHaveText(
        "Please enter a valid HTTP or HTTPS URL.",
      );

      await expect(
        page.locator("#jobUrl"),
      ).toHaveAttribute("aria-invalid", "true");

      const row = await findApplication(
        page,
        application.company,
      );

      await expect(
        page.getByRole("heading", {
          name: "No matching applications",
          exact: true,
        }),
      ).toBeVisible();

      await expect(row).toHaveCount(0);
    } finally {
      await cleanupApplication(
        page,
        application.company,
      );
    }
  });

  test("creates an application with required fields", async ({
    page,
  }) => {
    const application = createTestData();

    try {
      await fillApplicationForm(page, application);
      await submitApplication(page);

      const row = await findApplication(
        page,
        application.company,
      );

      await expect(row).toBeVisible();

      await expect(row).toContainText(
        application.jobTitle,
      );

      await expect(row).toContainText(
        application.location,
      );

      await expect(row).toContainText(
        application.jobType,
      );

      await expect(row).toContainText(
        application.status,
      );
    } finally {
      await cleanupApplication(
        page,
        application.company,
      );
    }
  });

  test("creates an application with all fields", async ({
    page,
  }) => {
    const application = createTestData({
      jobTitle: "Graduate AI Engineer",
      jobType: "Placement",
      status: "Interview",
      salary: "£30,000 per year",
      jobUrl: "https://example.com/careers/ai-engineer",
      notes: "Automated E2E application creation test.",
    });

    try {
      await fillApplicationForm(page, application);
      await submitApplication(page);

      const row = await findApplication(
        page,
        application.company,
      );

      await expect(row).toBeVisible();

      await row
        .getByRole("link", {
          name: `Edit application for ${application.company}`,
          exact: true,
        })
        .click();

      await expect(
        page.getByRole("heading", {
          name: "Edit application",
          exact: true,
        }),
      ).toBeVisible();

      await expect(
        page.locator("#company"),
      ).toHaveValue(application.company);

      await expect(
        page.locator("#jobTitle"),
      ).toHaveValue(application.jobTitle);

      await expect(
        page.locator("#location"),
      ).toHaveValue(application.location);

      await expect(
        page.locator("#jobType"),
      ).toHaveValue(application.jobType);

      await expect(
        page.locator("#applicationDate"),
      ).toHaveValue(application.applicationDate);

      await expect(
        page.locator("#status"),
      ).toHaveValue(application.status);

      await expect(
        page.locator("#salary"),
      ).toHaveValue(application.salary!);

      await expect(
        page.locator("#jobUrl"),
      ).toHaveValue(application.jobUrl!);

      await expect(
        page.locator("#notes"),
      ).toHaveValue(application.notes!);
    } finally {
      await cleanupApplication(
        page,
        application.company,
      );
    }
  });

  test("preserves the application after refresh", async ({
    page,
  }) => {
    const application = createTestData();

    try {
      await fillApplicationForm(page, application);
      await submitApplication(page);

      await expect(
        page.locator("#company"),
      ).toHaveValue("");

      await expect(
        page.locator("#jobTitle"),
      ).toHaveValue("");

      await expect(
        page.locator("#status"),
      ).toHaveValue("Applied");

      const row = await findApplication(
        page,
        application.company,
      );

      await expect(row).toBeVisible();

      await page.reload();

      await expect(row).toBeVisible();

      await expect(row).toContainText(
        application.jobTitle,
      );
    } finally {
      await cleanupApplication(
        page,
        application.company,
      );
    }
  });
});
