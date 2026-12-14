import { loadEnvFile } from "node:process";
import { existsSync } from "node:fs";

if (existsSync(".env.e2e.local")) {
  loadEnvFile(".env.e2e.local");
}

function requireEnvironmentVariable(name: string): string {
  const value = process.env[name];

  if (!value?.trim()) {
    throw new Error(
      `Missing required test environment variable: ${name}`,
    );
  }

  return value;
}

export function getTestCredentials(
  account: "primary" | "secondary" = "primary",
) {
  if (account === "secondary") {
    return {
      email: requireEnvironmentVariable("E2E_SECOND_USER_EMAIL"),
      password: requireEnvironmentVariable("E2E_SECOND_USER_PASSWORD"),
    };
  }

  return {
    email: requireEnvironmentVariable("E2E_USER_EMAIL"),
    password: requireEnvironmentVariable("E2E_USER_PASSWORD"),
  };
}
