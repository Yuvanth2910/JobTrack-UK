import {
  test,
  expect,
  type Page,
  type BrowserContext,
} from "@playwright/test";

import {
  createClient,
  type SupabaseClient,
} from "@supabase/supabase-js";

import { randomUUID } from "node:crypto";
import { existsSync } from "node:fs";
import { loadEnvFile } from "node:process";

import { login } from "./helpers/auth";
import { getTestCredentials } from "./helpers/credentials";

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

if (existsSync(".env.local")) {
  loadEnvFile(".env.local");
}

const applicationA = createTestData({
  jobTitle: "Security Test Engineer A",
  status: "Applied",
});

const applicationB = createTestData({
  jobTitle: "Security Test Engineer B",
  status: "Interview",
});

let contextA: BrowserContext;
let contextB: BrowserContext;

let pageA: Page;
let pageB: Page;

let clientA: SupabaseClient;
let clientB: SupabaseClient;

let userA: string;
let userB: string;

let idA: string;
let idB: string;

let baselineA: number;
let baselineB: number;

let attemptedA = false;
let attemptedB = false;

const unauthorizedInsertId = randomUUID();
const unauthorizedCompany = `E2E-${randomUUID()}`;

async function createAuthenticatedClient(
  account: "primary" | "secondary",
) {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key =
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

  if (!url || !key) {
    throw new Error(
      "Missing Supabase public configuration.",
    );
  }

  const client = createClient(url, key, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
      detectSessionInUrl: false,
    },
  });

  const credentials = getTestCredentials(account);

  const { data, error } =
    await client.auth.signInWithPassword(credentials);

  if (error || !data.user) {
    throw new Error(
      `Unable to authenticate ${account} security client.`,
    );
  }

  return {
    client,
    userId: data.user.id,
  };
}

async function readTotal(page: Page) {
  await page.goto("/");

  const value = page
    .locator("main p")
    .filter({
      hasText: /^Total applications$/,
    })
    .locator("../..")
    .getByRole("heading", { level: 3 });

  await expect(value).toHaveText(/^\d+$/);

  return Number(await value.innerText());
}

async function getApplicationId(
  page: Page,
  company: string,
) {
  const row = await findApplication(page, company);

  await expect(row).toBeVisible();

  const href = await row.getByRole("link", {
    name: company,
    exact: true,
  }).getAttribute("href");

  const match = href?.match(
    /^\/applications\/([0-9a-f-]{36})$/i,
  );

  if (!match) {
    throw new Error(
      "Unable to determine test application ID.",
    );
  }

  return match[1];
}

async function verifyNotFound(
  page: Page,
  path: string,
) {
  await page.goto(path);

  await expect(
    page.getByRole("heading", {
      name: "Application not found",
      exact: true,
    }),
  ).toBeVisible();
}

async function verifySearchIsolation(
  page: Page,
  company: string,
) {
  const row = await findApplication(page, company);

  await expect(row).toHaveCount(0);

  await expect(
    page.getByRole("heading", {
      name: "No matching applications",
      exact: true,
    }),
  ).toBeVisible();
}

async function verifyOwnRecord(
  client: SupabaseClient,
  id: string,
  owner: string,
  company: string,
  jobTitle: string,
  status: string,
) {
  const { data, error } = await client
    .from("applications")
    .select(
      "id, user_id, company_name, job_title, status",
    )
    .eq("id", id)
    .single();

  expect(error).toBeNull();

  expect(data).toEqual({
    id,
    user_id: owner,
    company_name: company,
    job_title: jobTitle,
    status,
  });
}

test.describe("Cross-account data isolation", () => {
  test.describe.configure({
    mode: "serial",
    retries: 0,
    timeout: 60000,
  });

  test.beforeAll(async ({ browser }, testInfo) => {
    testInfo.setTimeout(180000);

    const primary =
      await createAuthenticatedClient("primary");

    clientA = primary.client;
    userA = primary.userId;

    const secondary =
      await createAuthenticatedClient("secondary");

    clientB = secondary.client;
    userB = secondary.userId;

    // Never run isolation tests against the same account.
    expect(userA === userB).toBe(false);

    contextA = await browser.newContext();
    contextB = await browser.newContext();

    pageA = await contextA.newPage();
    pageB = await contextB.newPage();

    await login(pageA, "primary");
    await login(pageB, "secondary");

    baselineA = await readTotal(pageA);
    baselineB = await readTotal(pageB);

    attemptedA = true;

    await openApplicationForm(pageA);
    await fillApplicationForm(pageA, applicationA);
    await submitApplication(pageA);

    idA = await getApplicationId(
      pageA,
      applicationA.company,
    );

    attemptedB = true;

    await openApplicationForm(pageB);
    await fillApplicationForm(pageB, applicationB);
    await submitApplication(pageB);

    idB = await getApplicationId(
      pageB,
      applicationB.company,
    );

    expect(idA === idB).toBe(false);
  });

  test.afterAll(async ({}, testInfo) => {
    testInfo.setTimeout(180000);

    const errors: unknown[] = [];

    try {
      // Remove the attempted unauthorized insert if
      // a broken policy unexpectedly allowed it.
      if (clientB && userB) {
        try {
          const { error } = await clientB
            .from("applications")
            .delete()
            .eq("id", unauthorizedInsertId)
            .eq("user_id", userB)
            .eq("company_name", unauthorizedCompany);

          if (error) {
            throw new Error(
              "Unauthorized insert cleanup failed.",
            );
          }
        } catch (error) {
          errors.push(error);
        }
      }

      if (attemptedA && pageA && !pageA.isClosed()) {
        try {
          await cleanupApplication(
            pageA,
            applicationA.company,
          );
        } catch (error) {
          errors.push(error);
        }
      }

      if (attemptedB && pageB && !pageB.isClosed()) {
        try {
          await cleanupApplication(
            pageB,
            applicationB.company,
          );
        } catch (error) {
          errors.push(error);
        }
      }
    } finally {
      await Promise.allSettled([
        contextA?.close(),
        contextB?.close(),
        clientA?.auth.signOut({ scope: "local" }),
        clientB?.auth.signOut({ scope: "local" }),
      ]);
    }

    if (errors.length > 0) {
      throw new AggregateError(
        errors,
        "Security test cleanup failed.",
      );
    }
  });

  test("Account A can access its own application", async () => {
    const row = await findApplication(
      pageA,
      applicationA.company,
    );

    await expect(row).toBeVisible();

    await row.getByRole("link", {
      name: applicationA.company,
      exact: true,
    }).click();

    await expect(
      pageA.getByRole("heading", {
        name: applicationA.company,
        exact: true,
      }),
    ).toBeVisible();
  });

  test("Account B can access its own application", async () => {
    const row = await findApplication(
      pageB,
      applicationB.company,
    );

    await expect(row).toBeVisible();

    await row.getByRole("link", {
      name: applicationB.company,
      exact: true,
    }).click();

    await expect(
      pageB.getByRole("heading", {
        name: applicationB.company,
        exact: true,
      }),
    ).toBeVisible();
  });

  test("Account A cannot search Account B records", async () => {
    await verifySearchIsolation(
      pageA,
      applicationB.company,
    );
  });

  test("Account B cannot search Account A records", async () => {
    await verifySearchIsolation(
      pageB,
      applicationA.company,
    );
  });

  test("Account A cannot open Account B details", async () => {
    await verifyNotFound(
      pageA,
      `/applications/${idB}`,
    );
  });

  test("Account B cannot open Account A details", async () => {
    await verifyNotFound(
      pageB,
      `/applications/${idA}`,
    );
  });

  test("Account A cannot open Account B edit page", async () => {
    await verifyNotFound(
      pageA,
      `/applications/${idB}/edit`,
    );
  });

  test("Account B cannot open Account A edit page", async () => {
    await verifyNotFound(
      pageB,
      `/applications/${idA}/edit`,
    );
  });

  test("dashboard statistics remain isolated", async () => {
    expect(await readTotal(pageA))
      .toBe(baselineA + 1);

    expect(await readTotal(pageB))
      .toBe(baselineB + 1);

    await expect(
      pageA.getByRole("link", {
        name: applicationB.company,
        exact: true,
      }),
    ).toHaveCount(0);

    await expect(
      pageB.getByRole("link", {
        name: applicationA.company,
        exact: true,
      }),
    ).toHaveCount(0);
  });

  test("direct database reads respect RLS", async () => {
    const resultA = await clientA
      .from("applications")
      .select("id, user_id")
      .in("id", [idA, idB]);

    const resultB = await clientB
      .from("applications")
      .select("id, user_id")
      .in("id", [idA, idB]);

    expect(resultA.error).toBeNull();
    expect(resultB.error).toBeNull();

    expect(resultA.data).toEqual([
      { id: idA, user_id: userA },
    ]);

    expect(resultB.data).toEqual([
      { id: idB, user_id: userB },
    ]);
  });

  test("unauthorized database updates are blocked", async () => {
    const resultA = await clientA
      .from("applications")
      .update({ job_title: "Unauthorized update" })
      .eq("id", idB)
      .select("id");

    const resultB = await clientB
      .from("applications")
      .update({ job_title: "Unauthorized update" })
      .eq("id", idA)
      .select("id");

    expect(resultA.error).toBeNull();
    expect(resultB.error).toBeNull();

    expect(resultA.data).toEqual([]);
    expect(resultB.data).toEqual([]);

    await verifyOwnRecord(
      clientA,
      idA,
      userA,
      applicationA.company,
      applicationA.jobTitle,
      applicationA.status,
    );

    await verifyOwnRecord(
      clientB,
      idB,
      userB,
      applicationB.company,
      applicationB.jobTitle,
      applicationB.status,
    );
  });

  test("unauthorized database deletions are blocked", async () => {
    const resultA = await clientA
      .from("applications")
      .delete()
      .eq("id", idB)
      .select("id");

    const resultB = await clientB
      .from("applications")
      .delete()
      .eq("id", idA)
      .select("id");

    expect(resultA.error).toBeNull();
    expect(resultB.error).toBeNull();

    expect(resultA.data).toEqual([]);
    expect(resultB.data).toEqual([]);

    await verifyOwnRecord(
      clientA,
      idA,
      userA,
      applicationA.company,
      applicationA.jobTitle,
      applicationA.status,
    );

    await verifyOwnRecord(
      clientB,
      idB,
      userB,
      applicationB.company,
      applicationB.jobTitle,
      applicationB.status,
    );
  });

  test("unauthorized database inserts are blocked", async () => {
    const { error } = await clientA
      .from("applications")
      .insert({
        id: unauthorizedInsertId,
        user_id: userB,
        company_name: unauthorizedCompany,
        job_title: "Unauthorized insert",
        location: "Guildford, UK",
        employment_type: "Full-time",
        application_date: new Date()
          .toISOString()
          .slice(0, 10),
        status: "Applied",
      });

    expect(error?.code).toBe("42501");

    const result = await clientB
      .from("applications")
      .select("id")
      .eq("id", unauthorizedInsertId);

    expect(result.error).toBeNull();
    expect(result.data).toEqual([]);
  });

  test("original records remain unchanged", async () => {
    await verifyOwnRecord(
      clientA,
      idA,
      userA,
      applicationA.company,
      applicationA.jobTitle,
      applicationA.status,
    );

    await verifyOwnRecord(
      clientB,
      idB,
      userB,
      applicationB.company,
      applicationB.jobTitle,
      applicationB.status,
    );

    expect(await readTotal(pageA))
      .toBe(baselineA + 1);

    expect(await readTotal(pageB))
      .toBe(baselineB + 1);
  });
});
