import {
  test,
  expect,
  type Page,
  type Locator,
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

async function openDetails(
  page: Page,
  row: Locator,
  company: string,
) {
  await row
    .getByRole("link", {
      name: company,
      exact: true,
    })
    .click();

  const header = applicationHeader(page, company);

  await expect(header).toBeVisible();

  await expect(page).toHaveURL(
    /\/applications\/[0-9a-f-]{36}\/?$/i,
  );

  return header;
}

async function openDeleteDialog(
  page: Page,
  container: Locator,
  company: string,
) {
  if (
    !/^E2E-[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
      company,
    )
  ) {
    throw new Error(
      "Deletion refused: invalid test application identifier.",
    );
  }

  await container
    .getByRole("button", {
      name: `Delete application for ${company}`,
      exact: true,
    })
    .click();

  const dialog = page.getByRole("dialog", {
    name: "Delete application?",
    exact: true,
  });

  await expect(dialog).toBeVisible();

  await expect(
    dialog.getByText(company, {
      exact: true,
    }),
  ).toBeVisible();

  return dialog;
}

async function confirmDeletion(
  dialog: Locator,
) {
  await dialog
    .getByRole("button", {
      name: "Delete application",
      exact: true,
    })
    .click();

  await expect(dialog).toBeHidden({
    timeout: 15000,
  });
}

async function verifyApplicationAbsent(
  page: Page,
  company: string,
) {
  const row = await findApplication(page, company);

  await expect(
    page.getByRole("heading", {
      name: "No matching applications",
      exact: true,
    }),
  ).toBeVisible();

  await expect(row).toHaveCount(0);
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

test.describe("Application deletion", () => {
  test.describe.configure({
    retries: 0,
    timeout: 60000,
  });

  test.beforeEach(async ({ page }) => {
    await login(page);
  });

  test("opens the deletion confirmation dialog", async ({
    page,
  }) => {
    const application = createTestData();

    try {
      const row = await createAndFind(
        page,
        application,
      );

      const dialog = await openDeleteDialog(
        page,
        row,
        application.company,
      );

      await expect(
        dialog.getByRole("heading", {
          name: "Delete application?",
          exact: true,
        }),
      ).toBeVisible();

      await expect(
        dialog.getByRole("button", {
          name: "Cancel",
          exact: true,
        }),
      ).toBeVisible();

      await expect(
        dialog.getByRole("button", {
          name: "Delete application",
          exact: true,
        }),
      ).toBeVisible();

      await expect(dialog).toContainText(
        "This action is permanent and cannot be undone.",
      );
    } finally {
      await cleanupApplication(
        page,
        application.company,
      );
    }
  });

  test("displays the correct company name", async ({
    page,
  }) => {
    const application = createTestData();

    try {
      const row = await createAndFind(
        page,
        application,
      );

      const dialog = await openDeleteDialog(
        page,
        row,
        application.company,
      );

      await expect(
        dialog.locator("strong"),
      ).toHaveText(application.company);

      await expect(dialog).toHaveAccessibleDescription(
        `Are you sure you want to delete your application for ${application.company}? This action is permanent and cannot be undone.`,
      );
    } finally {
      await cleanupApplication(
        page,
        application.company,
      );
    }
  });

  test("cancels deletion without removing the record", async ({
    page,
  }) => {
    const application = createTestData();

    try {
      const row = await createAndFind(
        page,
        application,
      );

      const dialog = await openDeleteDialog(
        page,
        row,
        application.company,
      );

      await dialog
        .getByRole("button", {
          name: "Cancel",
          exact: true,
        })
        .click();

      await expect(dialog).toBeHidden();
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

  test("closes the confirmation dialog using Escape", async ({
    page,
  }) => {
    const application = createTestData();

    try {
      const row = await createAndFind(
        page,
        application,
      );

      const dialog = await openDeleteDialog(
        page,
        row,
        application.company,
      );

      await page.keyboard.press("Escape");

      await expect(dialog).toBeHidden();
      await expect(row).toBeVisible();

      await page.reload();

      await expect(row).toBeVisible();
    } finally {
      await cleanupApplication(
        page,
        application.company,
      );
    }
  });

  test("successfully deletes from the application table", async ({
    page,
  }) => {
    const application = createTestData();

    try {
      const row = await createAndFind(
        page,
        application,
      );

      const listingUrl = page.url();

      const dialog = await openDeleteDialog(
        page,
        row,
        application.company,
      );

      await confirmDeletion(dialog);

      await expect(row).toHaveCount(0);

      await expect(page).toHaveURL(listingUrl);

      await expect(
        page.getByRole("heading", {
          name: "No matching applications",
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

  test("successfully deletes from the details page", async ({
    page,
  }) => {
    const application = createTestData();

    try {
      const row = await createAndFind(
        page,
        application,
      );

      const header = await openDetails(
        page,
        row,
        application.company,
      );

      const dialog = await openDeleteDialog(
        page,
        header,
        application.company,
      );

      await confirmDeletion(dialog);

      await expect(page).toHaveURL(
        /\/applications\/?$/,
      );

      await verifyApplicationAbsent(
        page,
        application.company,
      );
    } finally {
      await cleanupApplication(
        page,
        application.company,
      );
    }
  });

  test("redirects to applications after details deletion", async ({
    page,
  }) => {
    const application = createTestData();

    try {
      const row = await createAndFind(
        page,
        application,
      );

      const header = await openDetails(
        page,
        row,
        application.company,
      );

      const dialog = await openDeleteDialog(
        page,
        header,
        application.company,
      );

      await confirmDeletion(dialog);

      await expect(page).toHaveURL(
        /\/applications\/?$/,
      );

      await expect(
        page.getByRole("heading", {
          name: "My applications",
          exact: true,
        }),
      ).toBeVisible();

      await expect(
        page.getByRole("heading", {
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

  test("deleted application remains absent after refresh", async ({
    page,
  }) => {
    const application = createTestData();

    try {
      const row = await createAndFind(
        page,
        application,
      );

      const dialog = await openDeleteDialog(
        page,
        row,
        application.company,
      );

      await confirmDeletion(dialog);

      await expect(row).toHaveCount(0);

      await page.reload();

      await expect(row).toHaveCount(0);

      await expect(
        page.getByRole("heading", {
          name: "No matching applications",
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

  test("deleted application URL displays the not-found page", async ({
    page,
  }) => {
    const application = createTestData();

    try {
      const row = await createAndFind(
        page,
        application,
      );

      const detailsPath = await row
        .getByRole("link", {
          name: application.company,
          exact: true,
        })
        .getAttribute("href");

      expect(detailsPath).toMatch(
        /^\/applications\/[0-9a-f-]{36}$/i,
      );

      const dialog = await openDeleteDialog(
        page,
        row,
        application.company,
      );

      await confirmDeletion(dialog);

      await expect(row).toHaveCount(0);

      await page.goto(detailsPath!);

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

      await page.goto(`${detailsPath}/edit`);

      await expect(
        page.getByRole("heading", {
          name: "Application not found",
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

  test("deleting one application preserves other applications", async ({
    page,
  }) => {
    const first = createTestData({
      jobTitle: "Software Engineer",
      status: "Applied",
    });

    const second = createTestData({
      jobTitle: "AI Engineer",
      status: "Interview",
    });

    try {
      await createAndFind(page, first);
      await createAndFind(page, second);

      const firstRow = await findApplication(
        page,
        first.company,
      );

      await expect(firstRow).toBeVisible();

      const dialog = await openDeleteDialog(
        page,
        firstRow,
        first.company,
      );

      await confirmDeletion(dialog);

      await verifyApplicationAbsent(
        page,
        first.company,
      );

      const secondRow = await findApplication(
        page,
        second.company,
      );

      await expect(secondRow).toBeVisible();

      await expect(secondRow).toContainText(
        second.jobTitle,
      );

      await expect(secondRow).toContainText(
        second.status,
      );

      await page.reload();

      await expect(secondRow).toBeVisible();
    } finally {
      await cleanupApplications(page, [
        first.company,
        second.company,
      ]);
    }
  });
});
