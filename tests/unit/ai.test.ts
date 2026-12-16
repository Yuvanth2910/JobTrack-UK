import {
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vitest";

vi.mock("server-only", () => ({}));

const mocks = vi.hoisted(() => ({
  generateText: vi.fn(),
  createGoogleGenerativeAI: vi.fn(),
  modelProvider: vi.fn(),
}));

vi.mock("ai", () => ({
  generateText: mocks.generateText,
}));

vi.mock("@ai-sdk/google", () => ({
  createGoogleGenerativeAI:
    mocks.createGoogleGenerativeAI,
}));

import {
  AI_LIMITS,
  getAIConfig,
} from "@/lib/ai/config";

import { getAIModel } from "@/lib/ai/provider";
import { getSystemPrompt } from "@/lib/ai/prompts";
import { handleAIError } from "@/lib/ai/errors";
import { generateAIResponse } from "@/lib/ai/generate";

import type {
  AIFeature,
  AIGenerationInput,
} from "@/lib/ai/types";

const features: AIFeature[] = [
  "career-assistant",
  "job-tracker",
  "job-description",
  "cv-analysis",
  "interview-coach",
  "writing-assistant",
  "learning-roadmap",
  "career-insights",
];

const validInput: AIGenerationInput = {
  feature: "career-assistant",
  prompt: "How should I prepare for a React interview?",
};

const mockResponse = {
  text: "Practise React hooks and component design.",
  usage: {
    inputTokens: 25,
    outputTokens: 12,
    totalTokens: 37,
  },
};

beforeEach(() => {
  vi.clearAllMocks();

  vi.stubEnv(
    "GOOGLE_GENERATIVE_AI_API_KEY",
    "test-api-key"
  );

  vi.stubEnv(
    "AI_MODEL",
    "gemini-3.1-flash-lite"
  );

  mocks.createGoogleGenerativeAI.mockReturnValue(
    mocks.modelProvider
  );

  mocks.modelProvider.mockReturnValue({
    modelId: "gemini-3.1-flash-lite",
  });

  mocks.generateText.mockResolvedValue(mockResponse);
});

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("AI configuration", () => {
  it("loads valid configuration", () => {
    expect(getAIConfig()).toEqual({
      apiKey: "test-api-key",
      model: "gemini-3.1-flash-lite",
    });
  });

  it("trims configuration values", () => {
    vi.stubEnv(
      "GOOGLE_GENERATIVE_AI_API_KEY",
      " test-api-key "
    );

    vi.stubEnv(
      "AI_MODEL",
      " gemini-3.1-flash-lite "
    );

    expect(getAIConfig()).toEqual({
      apiKey: "test-api-key",
      model: "gemini-3.1-flash-lite",
    });
  });

  it.each(["", " ", undefined])(
    "rejects missing or blank API key: %s",
    (value) => {
      vi.stubEnv(
        "GOOGLE_GENERATIVE_AI_API_KEY",
        value
      );

      expect(() => getAIConfig()).toThrow(
        "AI_CONFIGURATION_ERROR"
      );
    }
  );

  it.each(["", " ", undefined])(
    "rejects missing or blank model: %s",
    (value) => {
      vi.stubEnv("AI_MODEL", value);

      expect(() => getAIConfig()).toThrow(
        "AI_CONFIGURATION_ERROR"
      );
    }
  );

  it("defines safe initial generation limits", () => {
    expect(AI_LIMITS).toEqual({
      maxPromptLength: 12000,
      maxOutputTokens: 2048,
      timeoutMs: 30000,
      maxRetries: 0,
    });
  });
});

describe("AI model provider", () => {
  it("initialises the provider with the configured key", () => {
    getAIModel();

    expect(
      mocks.createGoogleGenerativeAI
    ).toHaveBeenCalledWith({
      apiKey: "test-api-key",
    });
  });

  it("selects the configured model", () => {
    getAIModel();

    expect(
      mocks.modelProvider
    ).toHaveBeenCalledWith(
      "gemini-3.1-flash-lite"
    );
  });

  it("does not initialise a provider without configuration", () => {
    vi.stubEnv(
      "GOOGLE_GENERATIVE_AI_API_KEY",
      ""
    );

    expect(() => getAIModel()).toThrow();

    expect(
      mocks.createGoogleGenerativeAI
    ).not.toHaveBeenCalled();
  });
});

describe("AI system prompts", () => {
  it.each(features)(
    "generates a system prompt for %s",
    (feature) => {
      const prompt = getSystemPrompt(feature);

      expect(prompt).toContain("JobTrack AI");
      expect(prompt).toContain("United Kingdom");
      expect(prompt).toContain("British English");
    }
  );

  it("provides distinct instructions for every feature", () => {
    const prompts = features.map((feature) => getSystemPrompt(feature));

    expect(new Set(prompts).size).toBe(
      features.length
    );
  });

  it("instructs the model not to fabricate qualifications", () => {
    expect(
      getSystemPrompt("career-assistant")
    ).toContain("Never invent qualifications");
  });

  it("includes untrusted-content instructions", () => {
    expect(
      getSystemPrompt("cv-analysis")
    ).toContain("untrusted data");
  });

  it("does not describe CV scores as official ATS results", () => {
    expect(
      getSystemPrompt("cv-analysis")
    ).toContain("official ATS assessment");
  });

  it("distinguishes interview feedback from hiring decisions", () => {
    expect(
      getSystemPrompt("interview-coach")
    ).toContain("not hiring decisions");
  });
});

describe("AI error handling", () => {
  it("handles configuration errors", () => {
    expect(
      handleAIError(
        new Error("AI_CONFIGURATION_ERROR")
      )
    ).toMatchObject({
      success: false,
      code: "CONFIGURATION_ERROR",
    });
  });

  it.each(["AbortError", "TimeoutError"])(
    "handles %s",
    (name) => {
      expect(handleAIError({ name })).toMatchObject({
        success: false,
        code: "TIMEOUT",
      });
    }
  );

  it("handles provider rate limits", () => {
    expect(
      handleAIError({ statusCode: 429 })
    ).toMatchObject({
      success: false,
      code: "RATE_LIMIT",
    });
  });

  it.each([500, 502, 503, 504])(
    "handles provider failure %s",
    (statusCode) => {
      expect(
        handleAIError({ statusCode })
      ).toMatchObject({
        success: false,
        code: "PROVIDER_UNAVAILABLE",
      });
    }
  );

  it.each([400, 401, 403, 404])(
    "safely handles provider status %s",
    (statusCode) => {
      expect(
        handleAIError({ statusCode })
      ).toMatchObject({
        success: false,
        code: "UNKNOWN_ERROR",
      });
    }
  );

  it.each([null, undefined, "error", 123])(
    "handles unexpected error values",
    (error) => {
      expect(handleAIError(error)).toMatchObject({
        success: false,
        code: "UNKNOWN_ERROR",
      });
    }
  );

  it("does not expose raw provider error details", () => {
    const result = handleAIError(
      new Error("Private credential: test-secret")
    );

    expect(JSON.stringify(result)).not.toContain(
      "test-secret"
    );
  });
});

describe("AI generation service", () => {
  it("generates a successful response", async () => {
    const result =
      await generateAIResponse(validInput);

    expect(result).toMatchObject({
      success: true,
      text: mockResponse.text,
      model: "gemini-3.1-flash-lite",
      usage: mockResponse.usage,
    });
  });

  it("returns generation duration", async () => {
    const result =
      await generateAIResponse(validInput);

    expect(result.success).toBe(true);

    if (result.success) {
      expect(result.durationMs).toBeGreaterThanOrEqual(0);
    }
  });

  it("uses the selected feature instructions", async () => {
    await generateAIResponse(validInput);

    expect(mocks.generateText).toHaveBeenCalledWith(
      expect.objectContaining({
        system: getSystemPrompt(
          "career-assistant"
        ),
        prompt: validInput.prompt,
      })
    );
  });

  it("enforces generation options", async () => {
    await generateAIResponse(validInput);

    expect(mocks.generateText).toHaveBeenCalledWith(
      expect.objectContaining({
        maxOutputTokens: 2048,
        maxRetries: 0,
        abortSignal: expect.any(AbortSignal),
      })
    );
  });

  it.each(features)(
    "supports generation for %s",
    async (feature) => {
      const result = await generateAIResponse({
        ...validInput,
        feature,
      });

      expect(result.success).toBe(true);
    }
  );

  it.each(["", " ", "\n\t"])(
    "rejects blank prompts",
    async (prompt) => {
      const result = await generateAIResponse({
        ...validInput,
        prompt,
      });

      expect(result).toMatchObject({
        success: false,
        code: "INVALID_INPUT",
      });

      expect(
        mocks.generateText
      ).not.toHaveBeenCalled();
    }
  );

  it("rejects prompts above the input limit", async () => {
    const result = await generateAIResponse({
      ...validInput,
      prompt: "a".repeat(12001),
    });

    expect(result).toMatchObject({
      success: false,
      code: "INVALID_INPUT",
    });

    expect(
      mocks.generateText
    ).not.toHaveBeenCalled();
  });

  it("accepts a prompt at the input limit", async () => {
    const result = await generateAIResponse({
      ...validInput,
      prompt: "a".repeat(12000),
    });

    expect(result.success).toBe(true);
  });

  it("rejects unsupported AI features", async () => {
    const result = await generateAIResponse({
      ...validInput,
      feature: "invalid-feature" as AIFeature,
    });

    expect(result).toMatchObject({
      success: false,
      code: "INVALID_INPUT",
    });

    expect(
      mocks.generateText
    ).not.toHaveBeenCalled();
  });

  it("trims the input prompt", async () => {
    await generateAIResponse({
      ...validInput,
      prompt: "  Interview preparation  ",
    });

    expect(mocks.generateText).toHaveBeenCalledWith(
      expect.objectContaining({
        prompt: "Interview preparation",
      })
    );
  });

  it("trims generated text", async () => {
    mocks.generateText.mockResolvedValue({
      ...mockResponse,
      text: "  AI response  ",
    });

    const result =
      await generateAIResponse(validInput);

    expect(result).toMatchObject({
      success: true,
      text: "AI response",
    });
  });

  it.each(["", " ", "\n"])(
    "rejects empty AI responses",
    async (text) => {
      mocks.generateText.mockResolvedValue({
        ...mockResponse,
        text,
      });

      const result =
        await generateAIResponse(validInput);

      expect(result).toMatchObject({
        success: false,
        code: "EMPTY_RESPONSE",
      });
    }
  );

  it("handles unavailable token counts", async () => {
    mocks.generateText.mockResolvedValue({
      ...mockResponse,
      usage: {},
    });

    const result =
      await generateAIResponse(validInput);

    expect(result).toMatchObject({
      success: true,
      usage: {
        inputTokens: null,
        outputTokens: null,
        totalTokens: null,
      },
    });
  });

  it("handles configuration failure without calling Gemini", async () => {
    vi.stubEnv("AI_MODEL", "");

    const result =
      await generateAIResponse(validInput);

    expect(result).toMatchObject({
      success: false,
      code: "CONFIGURATION_ERROR",
    });

    expect(
      mocks.generateText
    ).not.toHaveBeenCalled();
  });

  it.each([
    [429, "RATE_LIMIT"],
    [503, "PROVIDER_UNAVAILABLE"],
    [404, "UNKNOWN_ERROR"],
  ])(
    "handles provider status %s",
    async (statusCode, code) => {
      mocks.generateText.mockRejectedValue({
        statusCode,
      });

      const result =
        await generateAIResponse(validInput);

      expect(result).toMatchObject({
        success: false,
        code,
      });
    }
  );

  it("handles request timeout", async () => {
    mocks.generateText.mockRejectedValue({
      name: "TimeoutError",
    });

    const result =
      await generateAIResponse(validInput);

    expect(result).toMatchObject({
      success: false,
      code: "TIMEOUT",
    });
  });

  it("does not expose sensitive provider errors", async () => {
    mocks.generateText.mockRejectedValue(
      new Error("Private credential: test-secret")
    );

    const result =
      await generateAIResponse(validInput);

    expect(result.success).toBe(false);

    expect(JSON.stringify(result)).not.toContain(
      "test-secret"
    );
  });
});
