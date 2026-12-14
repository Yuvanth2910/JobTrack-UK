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
} from "./helpers/applications";

test.use({
  trace: "off",
  screenshot: "off",
  video: "off",
});

const applicationA = createTestData({
  jobTitle: "Cache Isolation Engineer A",
  status: "Interview",
});

const applicationB = createTestData({
  jobTitle: "Cache Isolation Engineer B",
  status: "Offer",
});

let contextA: BrowserContext;
let contextB: BrowserContext;
let guestContext: BrowserContext;

let pageA: Page;
let pageB: Page;

let idA: string;
let idB: string;

let attemptedA = false;
let attemptedB = false;

const protectedRoutes = [
  "/",
  "/applications",
  "/applications/new",
  "/analytics",
  "/settings",
];

async function createApplication(
  page: Page,
  application: ReturnType<typeof createTestData>,
) {
  await openApplicationForm(page);
  await fillApplicationForm(page, application);
  await submitApplication(page);

  const row = await findApplication(
    page,
    application.company,
  );

  await expect(row).toBeVisible();

  const href = await row
    .getByRole("link", {
      name: application.company,
      exact: true,
    })
    .getAttribute("href");

  const match = href?.match(
    /^\/applications\/([0-9a-f-]{36})$/i,
  );

  if (!match) {
    throw new Error(
      "Unable to identify temporary application.",
    );
  }

  return match[1];
}

async function readResponse(
  context: BrowserContext,
  route: string,
) {
  const response = await context.request.get(route, {
    maxRedirects: 0,
    headers: {
      Accept: "text/html",
    },
  });

  try {
    return {
      status: response.status(),
      headers: response.headers(),
      body: await response.text(),
    };
  } finally {
    await response.dispose();
  }
}

function verifyPrivateCache(
  headers: Record<string, string>,
) {
  const cacheControl =
    headers["cache-control"] ?? "";

  expect(cacheControl).toMatch(
    /(?:^|,\s*)private(?:,|$)/i,
  );

  expect(cacheControl).toMatch(
    /(?:^|,\s*)no-store(?:,|$)/i,
  );

  expect(cacheControl).not.toMatch(
    /(?:^|,\s*)public(?:,|$)/i,
  );

  expect(cacheControl).not.toMatch(
    /s-maxage\s*=\s*[1-9]\d*/i,
  );
}

function verifyNoLeak(
  body: string,
  marker: string,
) {
  // Avoid printing private response bodies on failure.
  expect(body.includes(marker)).toBe(false);
}

function verifyOwnData(
  body: string,
  marker: string,
) {
  expect(body.includes(marker)).toBe(true);
}

test.describe("Production cache isolation", () => {
  test.describe.configure({
    mode: "serial",
    retries: 0,
    timeout: 120000,
  });

  test.beforeAll(async ({ browser }, testInfo) => {
    testInfo.setTimeout(180000);

    contextA = await browser.newContext();
    contextB = await browser.newContext();
    guestContext = await browser.newContext();

    pageA = await contextA.newPage();
    pageB = await contextB.newPage();

    await login(pageA, "primary");
    await login(pageB, "secondary");

    attemptedA = true;
    idA = await createApplication(
      pageA,
      applicationA,
    );

    attemptedB = true;
    idB = await createApplication(
      pageB,
      applicationB,
    );

    expect(idA === idB).toBe(false);

    const rowA = await findApplication(
      pageA,
      applicationB.company,
    );

    const rowB = await findApplication(
      pageB,
      applicationA.company,
    );

    await expect(rowA).toHaveCount(0);
    await expect(rowB).toHaveCount(0);
  });

  test.afterAll(async ({}, testInfo) => {
    testInfo.setTimeout(180000);

    const errors: unknown[] = [];

    try {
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
        guestContext?.close(),
      ]);
    }

    if (errors.length > 0) {
      throw new AggregateError(
        errors,
        "Cache isolation cleanup failed.",
      );
    }
  });

  for (const route of protectedRoutes) {
    test(`private cache headers: ${route}`, async () => {
      for (const context of [contextA, contextB]) {
        const result = await readResponse(
          context,
          route,
        );

        expect(result.status).toBe(200);
        verifyPrivateCache(result.headers);
        expect(
          result.body.includes("NEXT_REDIRECT"),
        ).toBe(false);
      }
    });
  }

  test("dashboard responses isolate private data", async () => {
    const resultA = await readResponse(contextA, "/");
    const resultB = await readResponse(contextB, "/");

    verifyOwnData(resultA.body, applicationA.company);
    verifyNoLeak(resultA.body, applicationB.company);

    verifyOwnData(resultB.body, applicationB.company);
    verifyNoLeak(resultB.body, applicationA.company);
  });

  test("application list responses isolate private data", async () => {
    const resultA = await readResponse(
      contextA,
      "/applications",
    );

    const resultB = await readResponse(
      contextB,
      "/applications",
    );

    verifyOwnData(resultA.body, applicationA.company);
    verifyNoLeak(resultA.body, applicationB.company);

    verifyOwnData(resultB.body, applicationB.company);
    verifyNoLeak(resultB.body, applicationA.company);
  });

  test("identical search URLs remain account-specific", async () => {
    for (const [owner, other, company] of [
      [contextA, contextB, applicationA.company],
      [contextB, contextA, applicationB.company],
    ] as const) {
      const route =
        `/applications?search=${encodeURIComponent(company)}`;

      const own = await readResponse(owner, route);
      const foreign = await readResponse(other, route);

      verifyPrivateCache(own.headers);
      verifyPrivateCache(foreign.headers);

      verifyOwnData(own.body, company);

      // Search text itself may appear in the response.
      // Verify the actual result through the browser.
      const otherPage = await other.newPage();

      try {
        const row = await findApplication(
          otherPage,
          company,
        );

        await expect(row).toHaveCount(0);

        await expect(
          otherPage.getByRole("heading", {
            name: "No matching applications",
            exact: true,
          }),
        ).toBeVisible();
      } finally {
        await otherPage.close();
      }
    }
  });

  test("application details cannot leak across accounts", async () => {
    for (const [owner, other, id, company] of [
      [contextA, contextB, idA, applicationA.company],
      [contextB, contextA, idB, applicationB.company],
    ] as const) {
      const route = `/applications/${id}`;

      const own = await readResponse(owner, route);
      const foreign = await readResponse(other, route);

      expect(own.status).toBe(200);
      verifyPrivateCache(own.headers);
      verifyPrivateCache(foreign.headers);

      verifyOwnData(own.body, company);
      verifyNoLeak(foreign.body, company);
    }
  });

  test("application edit responses remain private", async () => {
    for (const [owner, other, id, company] of [
      [contextA, contextB, idA, applicationA.company],
      [contextB, contextA, idB, applicationB.company],
    ] as const) {
      const route = `/applications/${id}/edit`;

      const own = await readResponse(owner, route);
      const foreign = await readResponse(other, route);

      expect(own.status).toBe(200);
      verifyPrivateCache(own.headers);
      verifyPrivateCache(foreign.headers);

      verifyOwnData(own.body, company);
      verifyNoLeak(foreign.body, company);
    }
  });

  test("analytics and settings do not expose foreign markers", async () => {
    for (const route of ["/analytics", "/settings"]) {
      const resultA = await readResponse(contextA, route);
      const resultB = await readResponse(contextB, route);

      verifyNoLeak(resultA.body, applicationB.company);
      verifyNoLeak(resultB.body, applicationA.company);
    }
  });

  test("alternating authenticated requests remain isolated", async () => {
    for (let iteration = 0; iteration < 3; iteration++) {
      for (const [context, own, foreign] of [
        [
          contextA,
          applicationA.company,
          applicationB.company,
        ],
        [
          contextB,
          applicationB.company,
          applicationA.company,
        ],
      ] as const) {
        const result = await readResponse(
          context,
          "/applications",
        );

        verifyPrivateCache(result.headers);
        verifyOwnData(result.body, own);
        verifyNoLeak(result.body, foreign);
      }
    }
  });

  test("concurrent requests remain account-specific", async () => {
    const [resultA, resultB] = await Promise.all([
      readResponse(contextA, "/applications"),
      readResponse(contextB, "/applications"),
    ]);

    verifyOwnData(resultA.body, applicationA.company);
    verifyNoLeak(resultA.body, applicationB.company);

    verifyOwnData(resultB.body, applicationB.company);
    verifyNoLeak(resultB.body, applicationA.company);
  });

  for (const route of protectedRoutes) {
    test(`anonymous response isolation: ${route}`, async () => {
      const result = await readResponse(
        guestContext,
        route,
      );

      verifyNoLeak(result.body, applicationA.company);
      verifyNoLeak(result.body, applicationB.company);

      const redirectHeader =
        result.headers.location ?? "";

      const redirectsToLogin =
        (
          result.status >= 300 &&
          result.status < 400 &&
          redirectHeader.includes("/login")
        ) ||
        (
          result.status === 200 &&
          result.body.includes("NEXT_REDIRECT") &&
          result.body.includes("/login")
        );

      expect(redirectsToLogin).toBe(true);

      const guestPage = await guestContext.newPage();

      try {
        await guestPage.goto(route);

        await expect(guestPage).toHaveURL(
          (url) => url.pathname === "/login",
        );
      } finally {
        await guestPage.close();
      }
    });
  }

  test("anonymous application detail and edit responses are protected", async () => {
    for (const id of [idA, idB]) {
      for (const suffix of ["", "/edit"]) {
        const route = `/applications/${id}${suffix}`;

        const result = await readResponse(
          guestContext,
          route,
        );

        verifyNoLeak(result.body, applicationA.company);
        verifyNoLeak(result.body, applicationB.company);

        const guestPage = await guestContext.newPage();

        try {
          await guestPage.goto(route);

          await expect(guestPage).toHaveURL(
            (url) => url.pathname === "/login",
          );
        } finally {
          await guestPage.close();
        }
      }
    }
  });

  test("browser reload preserves account isolation", async () => {
    for (const [page, own, foreign] of [
      [
        pageA,
        applicationA.company,
        applicationB.company,
      ],
      [
        pageB,
        applicationB.company,
        applicationA.company,
      ],
    ] as const) {
      await page.goto("/applications");
      await page.reload();

      await expect(
        page.getByRole("link", {
          name: own,
          exact: true,
        }),
      ).toBeVisible();

      await expect(
        page.getByRole("link", {
          name: foreign,
          exact: true,
        }),
      ).toHaveCount(0);
    }
  });
});
