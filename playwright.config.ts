import { defineConfig, devices } from "@playwright/test";

export default defineConfig({
  testDir: "./tests/e2e",

  testMatch: "**/*.spec.ts",

  fullyParallel: false,

  forbidOnly: !!process.env.CI,

  retries: process.env.CI ? 2 : 0,

  workers: 1,

  timeout: 30000,

  expect: {
    timeout: 10000,
  },

  reporter: [
    ["list"],
    ["html", { open: "never" }],
  ],

  outputDir: "test-results",

  use: {
    baseURL: "http://localhost:3000",

    trace: "retain-on-failure",

    screenshot: "only-on-failure",

    video: "retain-on-failure",

    actionTimeout: 10000,

    navigationTimeout: 30000,
  },

  projects: [
    {
      name: "chromium",
      use: {
        ...devices["Desktop Chrome"],
      },
    },
  ],

  webServer: {
    command: "npm run dev -- --port 3000",

    url: "http://localhost:3000",

    reuseExistingServer: !process.env.CI,

    timeout: 120000,
  },
});
