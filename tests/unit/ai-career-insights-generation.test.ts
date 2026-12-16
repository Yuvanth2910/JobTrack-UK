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
  generateCareerInsights,
  validateInsightsActionPlan,
} from "@/lib/ai/career-insights/generate";

import {
  careerInsightsProviderSchema,
} from "@/lib/ai/career-insights/provider-schema";

import {
  CAREER_INSIGHTS_SYSTEM_PROMPT,
} from "@/lib/ai/career-insights/prompt";

import {
  buildCareerInsightsSnapshot,
} from "@/lib/ai/career-insights/context";

import {
  input,
  createContext,
  createInsights,
  metadata,
} from "../fixtures/career-insights";

const snapshot =
  buildCareerInsightsSnapshot(createContext());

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

  mockOutput(createInsights());
});

describe("Weekly action plan validation", () => {
  it.each([1, 2, 3, 4, 5, 6, 7])(
    "accepts %i consecutive days",
    (length) => {
      const insights = createInsights();

      insights.weeklyActionPlan = Array.from(
        { length },
        (_, index) => ({
          ...insights.weeklyActionPlan[0],
          day: index + 1,
        })
      );

      expect(
        validateInsightsActionPlan(insights)
      ).toBe(true);
    }
  );

  it.each([
    [],
    [2],
    [1, 1],
    [1, 3],
    [2, 1],
    [1, 2, 4],
    [1, 2, 3, 4, 5, 6, 7, 8],
  ])("rejects invalid action plan %#", (...days) => {
    const insights = createInsights();

    insights.weeklyActionPlan = days.map((day) => ({
      ...insights.weeklyActionPlan[0],
      day,
    }));

    expect(
      validateInsightsActionPlan(insights)
    ).toBe(false);
  });
});

describe("Career insights generation", () => {
  it("returns validated insights", async () => {
    expect(
      await generateCareerInsights(input, snapshot)
    ).toMatchObject({
      success: true,
      insights: createInsights(),
      model: metadata.model,
      usage: metadata.usage,
    });
  });

  it("returns generation duration", async () => {
    const result =
      await generateCareerInsights(input, snapshot);

    expect(result.success).toBe(true);

    if (result.success) {
      expect(result.durationMs)
        .toBeGreaterThanOrEqual(0);
    }
  });

  it("uses the configured structured output schema", async () => {
    await generateCareerInsights(input, snapshot);

    expect(mocks.object).toHaveBeenCalledWith({
      schema: careerInsightsProviderSchema,
    });
  });

  it("uses configured generation limits", async () => {
    await generateCareerInsights(input, snapshot);

    expect(mocks.generateText).toHaveBeenCalledWith(
      expect.objectContaining({
        model: "mock-model",
        system: CAREER_INSIGHTS_SYSTEM_PROMPT,
        output: "structured-output",
        maxOutputTokens: 4096,
        maxRetries: 0,
        abortSignal: expect.any(AbortSignal),
      })
    );
  });

  it("rejects invalid input before provider access", async () => {
    expect(
      await generateCareerInsights({
        ...input,
        careerGoal: "a".repeat(2001),
      }, snapshot)
    ).toMatchObject({
      success: false,
      code: "INVALID_INPUT",
    });

    expect(mocks.generateText).not.toHaveBeenCalled();
  });

  it.each([
    {},
    { ...createInsights(), summary: "" },
    { ...createInsights(), recommendations: [] },
    { ...createInsights(), unexpectedField: true },
  ])("rejects invalid provider output %#", async (output) => {
    mockOutput(output);

    expect(
      await generateCareerInsights(input, snapshot)
    ).toMatchObject({
      success: false,
      code: "UNKNOWN_ERROR",
    });
  });

  it("rejects nonconsecutive action-plan days", async () => {
    const insights = createInsights();

    insights.weeklyActionPlan[1].day = 3;

    mockOutput(insights);

    expect(
      await generateCareerInsights(input, snapshot)
    ).toMatchObject({
      success: false,
      code: "UNKNOWN_ERROR",
    });
  });

  it("removes unsupported findings for empty accounts", async () => {
    const emptySnapshot =
      buildCareerInsightsSnapshot(createContext(true));

    const result =
      await generateCareerInsights(input, emptySnapshot);

    expect(result).toMatchObject({
      success: true,
      insights: {
        strengths: [],
        areasForImprovement: [],
      },
    });
  });

  it("sends the supplied snapshot to the provider", async () => {
    await generateCareerInsights(input, snapshot);

    const options =
      mocks.generateText.mock.calls[0][0];

    expect(
      JSON.parse(options.prompt).applicationData
    ).toEqual(snapshot);
  });

  it("does not include excluded private fields", async () => {
    await generateCareerInsights(input, snapshot);

    const options =
      mocks.generateText.mock.calls[0][0];

    expect(options.prompt).not.toContain("PRIVATE_COMPANY");
    expect(options.prompt).not.toContain("PRIVATE_LOCATION");
  });

  it("handles missing token usage", async () => {
    mocks.generateText.mockResolvedValue({
      output: createInsights(),
      usage: {},
    });

    expect(
      await generateCareerInsights(input, snapshot)
    ).toMatchObject({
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

    await generateCareerInsights(
      input,
      snapshot,
      controller.signal
    );

    const signal =
      mocks.generateText.mock.calls[0][0].abortSignal;

    controller.abort();

    expect(signal.aborted).toBe(true);
  });

  it("rejects already cancelled requests", async () => {
    const controller = new AbortController();

    controller.abort();

    expect(
      await generateCareerInsights(
        input,
        snapshot,
        controller.signal
      )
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
        output: createInsights(),
        usage: {},
      };
    });

    expect(
      await generateCareerInsights(
        input,
        snapshot,
        controller.signal
      )
    ).toMatchObject({
      success: false,
    });
  });

  it("handles configuration failures", async () => {
    mocks.getAIConfig.mockImplementation(() => {
      throw new Error("AI_CONFIGURATION_ERROR");
    });

    expect(
      await generateCareerInsights(input, snapshot)
    ).toMatchObject({
      success: false,
      code: "CONFIGURATION_ERROR",
    });
  });

  it("handles provider timeouts", async () => {
    mocks.generateText.mockRejectedValue(
      new DOMException("Timed out", "TimeoutError")
    );

    expect(
      await generateCareerInsights(input, snapshot)
    ).toMatchObject({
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

      expect(
        await generateCareerInsights(input, snapshot)
      ).toMatchObject({
        success: false,
        code,
      });
    }
  );

  it("does not expose internal credentials", async () => {
    mocks.generateText.mockRejectedValue(
      new Error("Private credential: test-secret")
    );

    const result =
      await generateCareerInsights(input, snapshot);

    expect(result.success).toBe(false);
    expect(JSON.stringify(result))
      .not.toContain("test-secret");
  });
});
