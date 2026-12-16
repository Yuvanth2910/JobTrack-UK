import {
  afterEach,
  describe,
  expect,
  it,
  vi,
} from "vitest";

vi.mock("server-only", () => ({}));

import { isAIEnabled } from "@/lib/ai/enabled";
import { getAIConfig } from "@/lib/ai/config";

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("AI deployment configuration", () => {
  it.each([
    "development",
    "test",
  ])("defaults to enabled in %s", (environment) => {
    vi.stubEnv("NODE_ENV", environment);
    vi.stubEnv("AI_ENABLED", undefined);

    expect(isAIEnabled()).toBe(true);
  });

  it("defaults to disabled in production", () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("AI_ENABLED", undefined);

    expect(isAIEnabled()).toBe(false);
  });

  it.each([
    "true",
    "TRUE",
    " True ",
  ])("accepts enabled value %s", (value) => {
    vi.stubEnv("AI_ENABLED", value);

    expect(isAIEnabled()).toBe(true);
  });

  it.each([
    "false",
    "FALSE",
    " False ",
    "",
    " ",
    "yes",
    "1",
    "invalid",
  ])("rejects disabled or invalid value %s", (value) => {
    vi.stubEnv("AI_ENABLED", value);

    expect(isAIEnabled()).toBe(false);
  });

  it("allows explicit production opt-in", () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("AI_ENABLED", "true");

    expect(isAIEnabled()).toBe(true);
  });

  it("blocks explicit development opt-out", () => {
    vi.stubEnv("NODE_ENV", "development");
    vi.stubEnv("AI_ENABLED", "false");

    expect(isAIEnabled()).toBe(false);
  });

  it("blocks provider configuration when disabled", () => {
    vi.stubEnv("AI_ENABLED", "false");
    vi.stubEnv("GOOGLE_GENERATIVE_AI_API_KEY", "test-key");
    vi.stubEnv("AI_MODEL", "test-model");

    expect(() => getAIConfig()).toThrow(
      "AI_CONFIGURATION_ERROR"
    );
  });

  it("allows valid provider configuration when enabled", () => {
    vi.stubEnv("AI_ENABLED", "true");
    vi.stubEnv("GOOGLE_GENERATIVE_AI_API_KEY", "test-key");
    vi.stubEnv("AI_MODEL", "test-model");

    expect(getAIConfig()).toEqual({
      apiKey: "test-key",
      model: "test-model",
    });
  });
});
