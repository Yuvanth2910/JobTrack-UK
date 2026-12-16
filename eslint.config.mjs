import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,

  globalIgnores([
    "public/workers/pdf.worker.min.mjs",
    // Next.js generated files
    ".next/**",
    "out/**",
    "build/**",
    "next-env.d.ts",

    // Vitest generated reports
    "coverage/**",

    // Playwright generated reports and artifacts
    "playwright-report/**",
    "test-results/**",
    "blob-report/**",
    "playwright/.cache/**",
    "playwright/.auth/**",

    // Vercel generated files
    ".vercel/**",
  ]),
]);

export default eslintConfig;
