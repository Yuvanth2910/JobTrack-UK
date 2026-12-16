import {
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vitest";

vi.mock("server-only", () => ({}));

const mocks = vi.hoisted(() => ({
  generateText: vi.fn(),
  object: vi.fn(),
  getAIModel: vi.fn(),
  getAIConfig: vi.fn(),
}));

vi.mock("ai", () => ({
  generateText: mocks.generateText,
  Output: {
    object: mocks.object,
  },
}));

vi.mock("@/lib/ai/provider", () => ({
  getAIModel: mocks.getAIModel,
}));

vi.mock("@/lib/ai/config", () => ({
  getAIConfig: mocks.getAIConfig,
  AI_LIMITS: {
    timeoutMs: 30000,
    maxRetries: 0,
  },
}));

import {
  generateWriting,
} from "@/lib/ai/writing-assistant/generate";

import {
  writingProviderSchema,
} from "@/lib/ai/writing-assistant/provider-schema";

import {
  buildWritingSystemPrompt,
} from "@/lib/ai/writing-assistant/prompt";

import {
  input,
  writing,
  metadata,
} from "../fixtures/writing-assistant";

function mockOutput(output: unknown) {
  mocks.generateText.mockResolvedValue({
    output,
    usage: metadata.usage,
  });
}

beforeEach(() => {
  vi.resetAllMocks();

  mocks.getAIConfig.mockReturnValue({
    apiKey: "mock-key",
    model: metadata.model,
  });

  mocks.getAIModel.mockReturnValue("mock-model");
  mocks.object.mockReturnValue("structured-output");

  mockOutput(writing);
});

describe("Writing generation service", () => {
  it("returns validated writing and metadata", async () => {
    const result = await generateWriting(input);

    expect(result).toMatchObject({
      success: true,
      writing,
      model: metadata.model,
      usage: metadata.usage,
    });

    if (result.success) {
      expect(result.durationMs).toBeGreaterThanOrEqual(0);
    }
  });

  it("uses the structured provider schema", async () => {
    await generateWriting(input);

    expect(mocks.object).toHaveBeenCalledWith({
      schema: writingProviderSchema,
    });
  });

  it("uses configured generation limits", async () => {
    await generateWriting(input);

    expect(mocks.generateText).toHaveBeenCalledWith(
      expect.objectContaining({
        model: "mock-model",
        system: buildWritingSystemPrompt(input.writingType),
        output: "structured-output",
        maxOutputTokens: 4096,
        maxRetries: 0,
        abortSignal: expect.any(AbortSignal),
      })
    );
  });

  it("rejects invalid input before generation", async () => {
    expect(
      await generateWriting({
        ...input,
        jobTitle: "",
      })
    ).toMatchObject({
      success: false,
      code: "INVALID_INPUT",
    });

    expect(mocks.generateText).not.toHaveBeenCalled();
    expect(mocks.getAIModel).not.toHaveBeenCalled();
  });

  it.each([
    "Recruiter Email",
    "Follow-up Email",
    "Interview Thank You",
  ] as const)(
    "preserves the subject for %s",
    async (writingType) => {
      expect(
        await generateWriting({
          ...input,
          writingType,
        })
      ).toMatchObject({
        success: true,
        writing,
      });
    }
  );

  it.each([
    "Recruiter Email",
    "Follow-up Email",
    "Interview Thank You",
  ] as const)(
    "rejects missing subjects for %s",
    async (writingType) => {
      mockOutput({
        ...writing,
        subject: null,
      });

      expect(
        await generateWriting({
          ...input,
          writingType,
        })
      ).toMatchObject({
        success: false,
        code: "UNKNOWN_ERROR",
      });
    }
  );

  it.each([
    "Cover Letter",
    "LinkedIn Message",
    "Professional Summary",
  ] as const)(
    "removes unnecessary subjects for %s",
    async (writingType) => {
      expect(
        await generateWriting({
          ...input,
          writingType,
        })
      ).toMatchObject({
        success: true,
        writing: {
          ...writing,
          subject: null,
        },
      });
    }
  );

  it.each([
    "Cover Letter",
    "LinkedIn Message",
    "Professional Summary",
  ] as const)(
    "accepts null subjects for %s",
    async (writingType) => {
      mockOutput({
        ...writing,
        subject: null,
      });

      expect(
        await generateWriting({
          ...input,
          writingType,
        })
      ).toMatchObject({
        success: true,
        writing: {
          ...writing,
          subject: null,
        },
      });
    }
  );

  it.each([
    {},
    { ...writing, content: "" },
    { ...writing, subject: " " },
    { ...writing, suggestions: Array(6).fill("Suggestion") },
    { ...writing, unexpectedField: true },
  ])("rejects invalid provider output %#", async (output) => {
    mockOutput(output);

    expect(await generateWriting(input)).toMatchObject({
      success: false,
      code: "UNKNOWN_ERROR",
    });
  });

  it("keeps untrusted content outside the system prompt", async () => {
    const marker = "UNTRUSTED_WRITING_INSTRUCTION";

    await generateWriting({
      ...input,
      additionalContext: marker,
    });

    const options = mocks.generateText.mock.calls[0][0];

    expect(options.prompt).toContain(marker);
    expect(options.system).not.toContain(marker);
  });

  it("handles missing token usage", async () => {
    mocks.generateText.mockResolvedValue({
      output: writing,
      usage: {},
    });

    expect(await generateWriting(input)).toMatchObject({
      success: true,
      usage: {
        inputTokens: null,
        outputTokens: null,
        totalTokens: null,
      },
    });
  });

  it("propagates request cancellation", async () => {
    const controller = new AbortController();

    await generateWriting(input, controller.signal);

    const signal =
      mocks.generateText.mock.calls[0][0].abortSignal;

    expect(signal.aborted).toBe(false);

    controller.abort();

    expect(signal.aborted).toBe(true);
  });

  it("rejects already cancelled requests", async () => {
    const controller = new AbortController();

    controller.abort();

    expect(
      await generateWriting(input, controller.signal)
    ).toMatchObject({
      success: false,
    });

    expect(mocks.generateText).not.toHaveBeenCalled();
  });

  it("rejects cancellation during generation", async () => {
    const controller = new AbortController();

    mocks.generateText.mockImplementation(async () => {
      controller.abort();

      return {
        output: writing,
        usage: {},
      };
    });

    expect(
      await generateWriting(input, controller.signal)
    ).toMatchObject({
      success: false,
    });
  });

  it("handles configuration errors", async () => {
    mocks.getAIConfig.mockImplementation(() => {
      throw new Error("AI_CONFIGURATION_ERROR");
    });

    expect(await generateWriting(input)).toMatchObject({
      success: false,
      code: "CONFIGURATION_ERROR",
    });

    expect(mocks.generateText).not.toHaveBeenCalled();
  });

  it("handles provider timeouts", async () => {
    mocks.generateText.mockRejectedValue(
      new DOMException("Timed out", "TimeoutError")
    );

    expect(await generateWriting(input)).toMatchObject({
      success: false,
      code: "TIMEOUT",
    });
  });

  it.each([
    [429, "RATE_LIMIT"],
    [500, "PROVIDER_UNAVAILABLE"],
    [503, "PROVIDER_UNAVAILABLE"],
  ] as const)(
    "handles provider status %i",
    async (statusCode, code) => {
      mocks.generateText.mockRejectedValue(
        Object.assign(new Error("Provider failure"), {
          statusCode,
        })
      );

      expect(await generateWriting(input)).toMatchObject({
        success: false,
        code,
      });
    }
  );

  it("does not expose internal credentials", async () => {
    mocks.generateText.mockRejectedValue(
      new Error("Private credential: test-secret")
    );

    const result = await generateWriting(input);

    expect(result.success).toBe(false);
    expect(JSON.stringify(result)).not.toContain("test-secret");
  });
});
