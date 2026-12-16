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
  generateRoadmap,
  validateRoadmapSchedule,
} from "@/lib/ai/learning-roadmap/generate";

import {
  roadmapProviderSchema,
} from "@/lib/ai/learning-roadmap/provider-schema";

import {
  ROADMAP_SYSTEM_PROMPT,
} from "@/lib/ai/learning-roadmap/prompt";

import {
  input,
  createRoadmap,
  metadata,
} from "../fixtures/learning-roadmap";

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

  mockOutput(createRoadmap());
});

describe("Deterministic schedule validation", () => {
  it.each([4, 8, 12] as const)(
    "accepts valid %i-week schedules",
    (duration) => {
      expect(
        validateRoadmapSchedule(
          createRoadmap(duration),
          { ...input, duration }
        )
      ).toBe(true);
    }
  );

  it("rejects incorrect week counts", () => {
    expect(
      validateRoadmapSchedule(
        createRoadmap(8),
        input
      )
    ).toBe(false);
  });

  it("rejects incorrect week numbering", () => {
    const roadmap = createRoadmap();

    roadmap.weeks[0].week = 2;

    expect(
      validateRoadmapSchedule(roadmap, input)
    ).toBe(false);
  });

  it("rejects out-of-order weeks", () => {
    const roadmap = createRoadmap();

    roadmap.weeks.reverse();

    expect(
      validateRoadmapSchedule(roadmap, input)
    ).toBe(false);
  });

  it("rejects duplicate weekly titles", () => {
    const roadmap = createRoadmap();

    roadmap.weeks[1].title = roadmap.weeks[0].title;

    expect(
      validateRoadmapSchedule(roadmap, input)
    ).toBe(false);
  });

  it("normalises duplicate weekly titles", () => {
    const roadmap = createRoadmap();

    roadmap.weeks[1].title = "  LEARNING   MODULE 1 ";

    expect(
      validateRoadmapSchedule(roadmap, input)
    ).toBe(false);
  });

  it("rejects duplicate task titles within a week", () => {
    const roadmap = createRoadmap();

    roadmap.weeks[0].tasks[1].title =
      "  STUDY   FUNDAMENTALS ";

    expect(
      validateRoadmapSchedule(roadmap, input)
    ).toBe(false);
  });

  it("allows repeated task titles across different weeks", () => {
    expect(
      validateRoadmapSchedule(createRoadmap(), input)
    ).toBe(true);
  });

  it("rejects weekly budget overruns", () => {
    const roadmap = createRoadmap();

    roadmap.weeks[0].tasks[0].estimatedHours = 4.5;

    expect(
      validateRoadmapSchedule(roadmap, input)
    ).toBe(false);
  });

  it("accepts schedules below the weekly budget", () => {
    const roadmap = createRoadmap();

    roadmap.weeks[0].tasks[0].estimatedHours = 3;

    expect(
      validateRoadmapSchedule(roadmap, input)
    ).toBe(true);
  });

  it("accepts half-hour increments", () => {
    const roadmap = createRoadmap();

    roadmap.weeks[0].tasks[0].estimatedHours = 3.5;

    expect(
      validateRoadmapSchedule(roadmap, input)
    ).toBe(true);
  });

  it.each([0, -1, 0.25, 1.2, NaN, Infinity])(
    "rejects invalid task duration %s",
    (estimatedHours) => {
      const roadmap = createRoadmap();

      roadmap.weeks[0].tasks[0].estimatedHours =
        estimatedHours;

      expect(
        validateRoadmapSchedule(roadmap, input)
      ).toBe(false);
    }
  );

  it("supports a one-hour weekly budget", () => {
    const roadmap = createRoadmap();

    for (const week of roadmap.weeks) {
      week.tasks[0].estimatedHours = 0.5;
      week.tasks[1].estimatedHours = 0.5;
    }

    expect(
      validateRoadmapSchedule(roadmap, {
        ...input,
        weeklyHours: 1,
      })
    ).toBe(true);
  });
});

describe("Roadmap generation service", () => {
  it.each([4, 8, 12] as const)(
    "generates a valid %i-week roadmap",
    async (duration) => {
      const roadmap = createRoadmap(duration);

      mockOutput(roadmap);

      expect(
        await generateRoadmap({
          ...input,
          duration,
        })
      ).toMatchObject({
        success: true,
        roadmap,
        model: metadata.model,
        usage: metadata.usage,
      });
    }
  );

  it("returns generation duration", async () => {
    const result = await generateRoadmap(input);

    expect(result.success).toBe(true);

    if (result.success) {
      expect(result.durationMs)
        .toBeGreaterThanOrEqual(0);
    }
  });

  it("uses the structured provider schema", async () => {
    await generateRoadmap(input);

    expect(mocks.object).toHaveBeenCalledWith({
      schema: roadmapProviderSchema,
    });
  });

  it("uses configured generation limits", async () => {
    await generateRoadmap(input);

    expect(mocks.generateText).toHaveBeenCalledWith(
      expect.objectContaining({
        model: "mock-model",
        system: ROADMAP_SYSTEM_PROMPT,
        output: "structured-output",
        maxOutputTokens: 8192,
        maxRetries: 0,
        abortSignal: expect.any(AbortSignal),
      })
    );
  });

  it("rejects invalid input before generation", async () => {
    expect(
      await generateRoadmap({
        ...input,
        weeklyHours: 0,
      })
    ).toMatchObject({
      success: false,
      code: "INVALID_INPUT",
    });

    expect(mocks.generateText).not.toHaveBeenCalled();
  });

  it.each([
    {},
    { ...createRoadmap(), title: "" },
    { ...createRoadmap(), weeks: [] },
    { ...createRoadmap(), unexpectedField: true },
  ])("rejects invalid provider output %#", async (output) => {
    mockOutput(output);

    expect(
      await generateRoadmap(input)
    ).toMatchObject({
      success: false,
      code: "UNKNOWN_ERROR",
    });
  });

  it("rejects valid schemas with incorrect schedules", async () => {
    mockOutput(createRoadmap(8));

    expect(
      await generateRoadmap(input)
    ).toMatchObject({
      success: false,
      code: "UNKNOWN_ERROR",
    });
  });

  it("rejects generated weekly budget overruns", async () => {
    const roadmap = createRoadmap();

    roadmap.weeks[0].tasks[0].estimatedHours = 8;

    mockOutput(roadmap);

    expect(
      await generateRoadmap(input)
    ).toMatchObject({
      success: false,
      code: "UNKNOWN_ERROR",
    });
  });

  it("keeps untrusted content outside the system prompt", async () => {
    const marker = "UNTRUSTED_ROADMAP_INSTRUCTION";

    await generateRoadmap({
      ...input,
      learningGoals: marker,
    });

    const options =
      mocks.generateText.mock.calls[0][0];

    expect(options.prompt).toContain(marker);
    expect(options.system).not.toContain(marker);
  });

  it("handles missing token usage", async () => {
    mocks.generateText.mockResolvedValue({
      output: createRoadmap(),
      usage: {},
    });

    expect(
      await generateRoadmap(input)
    ).toMatchObject({
      success: true,
      usage: {
        inputTokens: null,
        outputTokens: null,
        totalTokens: null,
      },
    });
  });

  it("propagates cancellation signals", async () => {
    const controller = new AbortController();

    await generateRoadmap(input, controller.signal);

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
      await generateRoadmap(input, controller.signal)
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
        output: createRoadmap(),
        usage: {},
      };
    });

    expect(
      await generateRoadmap(input, controller.signal)
    ).toMatchObject({
      success: false,
    });
  });

  it("handles configuration errors", async () => {
    mocks.getAIConfig.mockImplementation(() => {
      throw new Error("AI_CONFIGURATION_ERROR");
    });

    expect(
      await generateRoadmap(input)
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
      await generateRoadmap(input)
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
        await generateRoadmap(input)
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

    const result = await generateRoadmap(input);

    expect(result.success).toBe(false);

    expect(JSON.stringify(result))
      .not.toContain("test-secret");
  });
});
