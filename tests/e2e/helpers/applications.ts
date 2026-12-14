import { randomUUID } from "node:crypto";
import { expect, type Page } from "@playwright/test";

export interface TestApplication {
  company: string;
  jobTitle: string;
  location: string;
  jobType: string;
  applicationDate: string;
  status: string;
  salary?: string;
  jobUrl?: string;
  notes?: string;
}

export function createTestData(
  overrides: Partial<TestApplication> = {},
): TestApplication {
  return {
    company: `E2E-${randomUUID()}`,
    jobTitle: "Junior Software Engineer",
    location: "Guildford, UK",
    jobType: "Full-time",
    applicationDate: new Date().toISOString().slice(0, 10),
    status: "Applied",
    ...overrides,
  };
}

export async function openApplicationForm(
  page: Page,
): Promise<void> {
  await page.goto("/applications/new");

  await expect(
    page.getByRole("heading", {
      name: "Add new application",
      exact: true,
    }),
  ).toBeVisible();
}

export async function fillApplicationForm(
  page: Page,
  application: TestApplication,
): Promise<void> {
  await page.locator("#company").fill(application.company);
  await page.locator("#jobTitle").fill(application.jobTitle);
  await page.locator("#location").fill(application.location);

  await page
    .locator("#jobType")
    .selectOption(application.jobType);

  await page
    .locator("#applicationDate")
    .fill(application.applicationDate);

  await page
    .locator("#status")
    .selectOption(application.status);

  await page
    .locator("#salary")
    .fill(application.salary ?? "");

  await page
    .locator("#jobUrl")
    .fill(application.jobUrl ?? "");

  await page
    .locator("#notes")
    .fill(application.notes ?? "");
}

export async function submitApplication(
  page: Page,
): Promise<void> {
  await page
    .getByRole("button", {
      name: "Submit application",
      exact: true,
    })
    .click();

  await expect(
    page.getByText("Application saved successfully!", {
      exact: true,
    }),
  ).toBeVisible({ timeout: 15000 });
}

export async function findApplication(
  page: Page,
  company: string,
) {
  const params = new URLSearchParams({
    search: company,
  });

  await page.goto(`/applications?${params.toString()}`);

  await expect(
    page.getByRole("heading", {
      name: "Matching applications",
      exact: true,
    }),
  ).toBeVisible();

  return page.getByRole("row").filter({
    has: page.getByRole("link", {
      name: company,
      exact: true,
    }),
  });
}

export async function cleanupApplication(
  page: Page,
  company: string,
): Promise<void> {
  if (
    !/^E2E-[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
      company,
    )
  ) {
    throw new Error(
      "Cleanup refused: invalid test application identifier.",
    );
  }

  const row = await findApplication(page, company);

  await expect(
    row.or(
      page.getByRole("heading", {
        name: "No matching applications",
        exact: true,
      }),
    ),
  ).toBeVisible();

  const count = await row.count();

  if (count === 0) {
    return;
  }

  if (count !== 1) {
    throw new Error(
      "Cleanup refused: multiple matching applications.",
    );
  }

  await row
    .getByRole("button", {
      name: `Delete application for ${company}`,
      exact: true,
    })
    .click();

  const dialog = page.getByRole("dialog", {
    name: "Delete application?",
  });

  await expect(dialog).toBeVisible();

  await expect(
    dialog.getByText(company, { exact: true }),
  ).toBeVisible();

  await dialog
    .getByRole("button", {
      name: "Delete application",
      exact: true,
    })
    .click();

  await expect(dialog).toBeHidden();

  await expect(row).toHaveCount(0);

  await page.reload();

  await expect(
    page.getByRole("heading", {
      name: "No matching applications",
      exact: true,
    }),
  ).toBeVisible();
}
