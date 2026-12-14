import { defineConfig } from "vitest/config";
import { fileURLToPath } from "node:url";

export default defineConfig({
  resolve: {
    alias: {
      "@": fileURLToPath(
        new URL("./src", import.meta.url),
      ),
    },
  },

  test: {
    environment: "node",

    globals: false,

    include: [
      "tests/unit/**/*.test.ts",
      "tests/integration/**/*.test.ts",
    ],

    clearMocks: true,
    restoreMocks: true,

    coverage: {
      provider: "v8",

      reporter: [
        "text",
        "html",
        "json-summary",
      ],

      reportsDirectory: "./coverage",

      include: [
        "src/lib/validations/**/*.ts",
        "src/lib/dashboard/statistics.ts",
        "src/lib/analytics/statistics.ts",
        "src/lib/notifications/statistics.ts",
        "src/lib/notifications/storage.ts",
      ],

      thresholds: {
        statements: 90,
        branches: 90,
        functions: 90,
        lines: 90,
      },
    },
  },
});
