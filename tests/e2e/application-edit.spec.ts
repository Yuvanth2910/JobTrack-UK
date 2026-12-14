import { test, expect, type Page } from "@playwright/test";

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

async function openEditPage(
  page: Page,
  application: TestApplication,
) {
  const row = await createAndFind(page, application);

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

  await expect(page).toHaveURL(
    /\/applications\/[0-9a-f-]{36}\/edit\/?$/i,
  );
}

function editForm(page: Page) {
  return page.locator("form").filter({
    has: page.getByRole("button", {
      name: "Save changes",
      exact: true,
    }),
  });
}

async function saveChanges(page: Page) {
  await editForm(page)
    .getByRole("button", {
      name: "Save changes",
      exact: true,
    })
    .click();

  await expect(
    page.getByText(
      "Application updated successfully!",
      { exact: true },
    ),
  ).toBeVisible({ timeout: 15000 });
}

async function verifyFormValues(
  page: Page,
  application: TestApplication,
) {
  const form = editForm(page);

  const fields = {
    company: application.company,
    jobTitle: application.jobTitle,
    location: application.location,
    jobType: application.jobType,
    applicationDate: application.applicationDate,
    status: application.status,
    salary: application.salary ?? "",
    jobUrl: application.jobUrl ?? "",
    notes: application.notes ?? "",
  };

  for (const [field, value] of Object.entries(fields)) {
    await expect(
      form.locator(`#${field}`),
    ).toHaveValue(value);
  }
}

async function verifyPersistedChanges(
  page: Page,
  application: TestApplication,
) {
  await page.reload();

  await expect(
    page.getByRole("heading", {
      name: "Edit application",
      exact: true,
    }),
  ).toBeVisible();

  await verifyFormValues(page, application);
}

async function cleanupApplications(
  page: Page,
  companies: string[],
) {
  const errors: unknown[] = [];

  for (const company of new Set(companies)) {
    try {
      await cleanupApplication(page, company);
    } catch (error) {
      errors.push(error);
    }
  }

  if (errors.length > 0) {
    throw new AggregateError(
      errors,
      "One or more test application cleanup operations failed.",
    );
  }
}

test.describe("Application editing", () => {
  test.describe.configure({
    retries: 0,
    timeout: 60000,
  });

  test.beforeEach(async ({ page }) => {
    await login(page);
  });

  test("opens the edit page from the application table", async ({
    page,
  }) => {
    const application = createTestData();

    try {
      await openEditPage(page, application);

      await expect(
        editForm(page).getByRole("button", {
          name: "Save changes",
          exact: true,
        }),
      ).toBeVisible();

      await expect(
        editForm(page).locator("#company"),
      ).toHaveValue(application.company);
    } finally {
      await cleanupApplication(
        page,
        application.company,
      );
    }
  });

  test("opens the edit page from application details", async ({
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
          name: application.company,
          exact: true,
        })
        .click();

      const header = page.locator("section").filter({
        has: page.getByRole("heading", {
          name: application.company,
          exact: true,
        }),
      });

      await expect(header).toBeVisible();

      await header
        .getByRole("link", {
          name: "Edit application",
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
        editForm(page).locator("#company"),
      ).toHaveValue(application.company);
    } finally {
      await cleanupApplication(
        page,
        application.company,
      );
    }
  });

  test("prepopulates all existing application fields", async ({
    page,
  }) => {
    const application = createTestData({
      jobTitle: "Graduate AI Engineer",
      location: "London, UK",
      jobType: "Placement",
      applicationDate: "2026-12-10",
      status: "Interview",
      salary: "£30,000 per year",
      jobUrl: "https://example.com/careers/ai",
      notes: "Original application notes.",
    });

    try {
      await openEditPage(page, application);

      await verifyFormValues(page, application);
    } finally {
      await cleanupApplication(
        page,
        application.company,
      );
    }
  });

  test("updates the company name and job title", async ({
    page,
  }) => {
    const application = createTestData();

    const updated = {
      ...application,
      company: createTestData().company,
      jobTitle: "Graduate Full Stack Developer",
    };

    try {
      await openEditPage(page, application);

      const originalUrl = page.url();

      await editForm(page)
        .locator("#company")
        .fill(updated.company);

      await editForm(page)
        .locator("#jobTitle")
        .fill(updated.jobTitle);

      await saveChanges(page);

      await verifyPersistedChanges(page, updated);

      await expect(page).toHaveURL(originalUrl);

      const oldRow = await findApplication(
        page,
        application.company,
      );

      await expect(
        page.getByRole("heading", {
          name: "No matching applications",
          exact: true,
        }),
      ).toBeVisible();

      await expect(oldRow).toHaveCount(0);

      const updatedRow = await findApplication(
        page,
        updated.company,
      );

      await expect(updatedRow).toBeVisible();

      await expect(updatedRow).toContainText(
        updated.jobTitle,
      );
    } finally {
      await cleanupApplications(page, [
        application.company,
        updated.company,
      ]);
    }
  });

  test("updates location and employment type", async ({
    page,
  }) => {
    const application = createTestData();

    const updated = {
      ...application,
      location: "Manchester, UK",
      jobType: "Contract",
    };

    try {
      await openEditPage(page, application);

      await editForm(page)
        .locator("#location")
        .fill(updated.location);

      await editForm(page)
        .locator("#jobType")
        .selectOption(updated.jobType);

      await saveChanges(page);

      await verifyPersistedChanges(page, updated);
    } finally {
      await cleanupApplication(
        page,
        application.company,
      );
    }
  });

  test("updates application date and status", async ({
    page,
  }) => {
    const application = createTestData({
      applicationDate: "2026-12-01",
      status: "Applied",
    });

    const updated = {
      ...application,
      applicationDate: "2026-12-12",
      status: "Interview",
    };

    try {
      await openEditPage(page, application);

      await editForm(page)
        .locator("#applicationDate")
        .fill(updated.applicationDate);

      await editForm(page)
        .locator("#status")
        .selectOption(updated.status);

      await saveChanges(page);

      await verifyPersistedChanges(page, updated);
    } finally {
      await cleanupApplication(
        page,
        application.company,
      );
    }
  });

  test("updates salary job URL and notes", async ({
    page,
  }) => {
    const application = createTestData({
      salary: "£25,000 per year",
      jobUrl: "https://example.com/original",
      notes: "Original notes.",
    });

    const updated = {
      ...application,
      salary: "£35,000 per year",
      jobUrl: "https://example.com/updated",
      notes: "Technical interview scheduled.",
    };

    try {
      await openEditPage(page, application);

      await editForm(page)
        .locator("#salary")
        .fill(updated.salary);

      await editForm(page)
        .locator("#jobUrl")
        .fill(updated.jobUrl);

      await editForm(page)
        .locator("#notes")
        .fill(updated.notes);

      await saveChanges(page);

      await verifyPersistedChanges(page, updated);
    } finally {
      await cleanupApplication(
        page,
        application.company,
      );
    }
  });

  test("rejects invalid updated information", async ({
    page,
  }) => {
    const application = createTestData({
      jobUrl: "https://example.com/original",
    });

    try {
      await openEditPage(page, application);

      await editForm(page)
        .locator("#jobUrl")
        .fill("ftp://example.com/invalid");

      await editForm(page)
        .getByRole("button", {
          name: "Save changes",
          exact: true,
        })
        .click();

      await expect(
        editForm(page).locator("#jobUrl-error"),
      ).toHaveText(
        "Please enter a valid HTTP or HTTPS URL.",
      );

      await expect(
        editForm(page).locator("#jobUrl"),
      ).toHaveAttribute("aria-invalid", "true");

      await expect(
        page.getByText(
          "Application updated successfully!",
          { exact: true },
        ),
      ).toHaveCount(0);

      await verifyPersistedChanges(
        page,
        application,
      );
    } finally {
      await cleanupApplication(
        page,
        application.company,
      );
    }
  });

  test("cancels editing without saving changes", async ({
    page,
  }) => {
    const application = createTestData();

    try {
      await openEditPage(page, application);

      const editUrl = page.url();

      await editForm(page)
        .locator("#jobTitle")
        .fill("Unsaved job title");

      await editForm(page)
        .locator("#status")
        .selectOption("Rejected");

      await editForm(page)
        .getByRole("link", {
          name: "Cancel",
          exact: true,
        })
        .click();

      await expect(page).toHaveURL(
        /\/applications\/[0-9a-f-]{36}\/?$/i,
      );

      const header = page.locator("section").filter({
        has: page.getByRole("heading", {
          name: application.company,
          exact: true,
        }),
      });

      await expect(
        header.getByText(application.jobTitle, {
          exact: true,
        }),
      ).toBeVisible();

      await expect(
        header.getByText(application.status, {
          exact: true,
        }),
      ).toBeVisible();

      await page.goto(editUrl);

      await verifyFormValues(page, application);
    } finally {
      await cleanupApplication(
        page,
        application.company,
      );
    }
  });

  test("preserves updated information after refresh", async ({
    page,
  }) => {
    const application = createTestData();

    const updated = {
      ...application,
      jobTitle: "Machine Learning Engineer",
      location: "Cambridge, UK",
      jobType: "Placement",
      applicationDate: "2026-12-13",
      status: "Offer",
      salary: "£38,000 per year",
      jobUrl: "https://example.com/careers/ml",
      notes: "Offer received. Review contract.",
    };

    try {
      await openEditPage(page, application);

      const form = editForm(page);

      await form.locator("#jobTitle").fill(updated.jobTitle);
      await form.locator("#location").fill(updated.location);
      await form.locator("#jobType").selectOption(updated.jobType);

      await form
        .locator("#applicationDate")
        .fill(updated.applicationDate);

      await form.locator("#status").selectOption(updated.status);
      await form.locator("#salary").fill(updated.salary);
      await form.locator("#jobUrl").fill(updated.jobUrl);
      await form.locator("#notes").fill(updated.notes);

      await saveChanges(page);

      await verifyPersistedChanges(page, updated);

      const row = await findApplication(
        page,
        updated.company,
      );

      await expect(row).toBeVisible();
      await expect(row).toContainText(updated.jobTitle);
      await expect(row).toContainText(updated.location);
      await expect(row).toContainText(updated.jobType);
      await expect(row).toContainText(updated.status);
    } finally {
      await cleanupApplication(
        page,
        application.company,
      );
    }
  });
});
