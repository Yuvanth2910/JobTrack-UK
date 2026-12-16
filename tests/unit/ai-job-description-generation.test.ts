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
  analyseJobDescription,
} from "@/lib/ai/job-description/generate";

import {
  jobDescriptionAnalysisSchema,
  type JobDescriptionAnalysis,
} from "@/lib/ai/job-description/schema";

import {
  JOB_DESCRIPTION_SYSTEM_PROMPT,
} from "@/lib/ai/job-description/prompt";

const input = {
  jobTitle: "Graduate Developer",
  company: "Example Technology Ltd",
  description:
    "We are hiring a graduate developer in London. Candidates should have knowledge of React, TypeScript, SQL and REST APIs.",
  consent: true as const,
};

const analysis: JobDescriptionAnalysis = {
  roleTitle: "Graduate Developer",
  companyName: "Example Technology Ltd",
  roleSummary: "A graduate developer role in London.",
  experienceLevel: "Graduate",

  technicalSkills: {
    essential: [],
    desirable: [],
    unspecified: [
      "React",
      "TypeScript",
      "SQL",
      "REST APIs",
    ],
  },

  softSkills: [],
  responsibilities: [],

  qualifications: {
    essential: [],
    desirable: [],
    unspecified: [],
  },

  employmentDetails: {
    employmentType: null,
    location: "London",
    workArrangement: null,
    salary: null,
    visaSponsorship: null,
  },

  interviewTopics: [],
  preparationSteps: [],
  missingInformation: [],
};

beforeEach(() => {
  vi.resetAllMocks();

  mocks.getAIConfig.mockReturnValue({
    apiKey: "mock-key",
    model: "gemini-3.1-flash-lite",
  });

  mocks.getAIModel.mockReturnValue("mock-model");

  mocks.object.mockReturnValue("structured-output");

  mocks.generateText.mockResolvedValue({
    output: analysis,
    usage: {
      inputTokens: 100,
      outputTokens: 200,
      totalTokens: 300,
    },
  });
});

describe("Job description generation service", () => {
  it("returns validated structured analysis", async () => {
    const result = await analyseJobDescription(input);

    expect(result).toMatchObject({
      success: true,
      analysis,
      model: "gemini-3.1-flash-lite",
      usage: {
        inputTokens: 100,
        outputTokens: 200,
        totalTokens: 300,
      },
    });
  });

  it("returns a non-negative generation duration", async () => {
    const result = await analyseJobDescription(input);

    expect(result.success).toBe(true);

    if (result.success) {
      expect(result.durationMs).toBeGreaterThanOrEqual(0);
    }
  });

  it("uses the structured output schema", async () => {
    await analyseJobDescription(input);

    expect(mocks.object).toHaveBeenCalledWith({
      schema: jobDescriptionAnalysisSchema,
    });
  });

  it("uses the configured model and generation limits", async () => {
    await analyseJobDescription(input);

    expect(mocks.generateText).toHaveBeenCalledWith(
      expect.objectContaining({
        model: "mock-model",
        system: JOB_DESCRIPTION_SYSTEM_PROMPT,
        output: "structured-output",
        maxOutputTokens: 4096,
        maxRetries: 0,
        abortSignal: expect.any(AbortSignal),
      })
    );
  });

  it("rejects invalid input before contacting the provider", async () => {
    const result = await analyseJobDescription({
      ...input,
      description: "Too short",
    });

    expect(result).toMatchObject({
      success: false,
      code: "INVALID_INPUT",
    });

    expect(mocks.generateText).not.toHaveBeenCalled();
    expect(mocks.getAIModel).not.toHaveBeenCalled();
  });

  it("keeps user instructions outside the system prompt", async () => {
    const marker = "UNTRUSTED_INSTRUCTION_TEST";

    await analyseJobDescription({
      ...input,
      description: input.description + " " + marker,
    });

    const options =
      mocks.generateText.mock.calls[0][0];

    expect(options.prompt).toContain(marker);
    expect(options.system).not.toContain(marker);
  });

  it("rejects invalid structured output", async () => {
    mocks.generateText.mockResolvedValue({
      output: {
        roleTitle: "Incomplete analysis",
      },
      usage: {},
    });

    const result = await analyseJobDescription(input);

    expect(result).toMatchObject({
      success: false,
      code: "UNKNOWN_ERROR",
    });
  });

  it("rejects unexpected output properties", async () => {
    mocks.generateText.mockResolvedValue({
      output: {
        ...analysis,
        atsScore: 100,
      },
      usage: {},
    });

    const result = await analyseJobDescription(input);

    expect(result.success).toBe(false);
  });

  it("handles unavailable token usage", async () => {
    mocks.generateText.mockResolvedValue({
      output: analysis,
      usage: {},
    });

    const result = await analyseJobDescription(input);

    expect(result).toMatchObject({
      success: true,
      usage: {
        inputTokens: null,
        outputTokens: null,
        totalTokens: null,
      },
    });
  });

  it("propagates request cancellation to the provider signal", async () => {
    const controller = new AbortController();

    await analyseJobDescription(
      input,
      controller.signal
    );

    const signal =
      mocks.generateText.mock.calls[0][0].abortSignal;

    expect(signal.aborted).toBe(false);

    controller.abort();

    expect(signal.aborted).toBe(true);
  });

  it("handles configuration errors", async () => {
    mocks.getAIConfig.mockImplementation(() => {
      throw new Error("AI_CONFIGURATION_ERROR");
    });

    const result = await analyseJobDescription(input);

    expect(result).toMatchObject({
      success: false,
      code: "CONFIGURATION_ERROR",
    });

    expect(mocks.generateText).not.toHaveBeenCalled();
  });

  it("handles provider timeouts", async () => {
    mocks.generateText.mockRejectedValue(
      new DOMException("Timed out", "TimeoutError")
    );

    const result = await analyseJobDescription(input);

    expect(result).toMatchObject({
      success: false,
      code: "TIMEOUT",
    });
  });

  it("handles provider rate limits", async () => {
    mocks.generateText.mockRejectedValue(
      Object.assign(new Error("Rate limited"), {
        statusCode: 429,
      })
    );

    const result = await analyseJobDescription(input);

    expect(result).toMatchObject({
      success: false,
      code: "RATE_LIMIT",
    });
  });

  it("handles provider unavailability", async () => {
    mocks.generateText.mockRejectedValue(
      Object.assign(new Error("Unavailable"), {
        statusCode: 503,
      })
    );

    const result = await analyseJobDescription(input);

    expect(result).toMatchObject({
      success: false,
      code: "PROVIDER_UNAVAILABLE",
    });
  });

  it("does not expose internal provider errors", async () => {
    mocks.generateText.mockRejectedValue(
      new Error("Private credential: test-secret")
    );

    const result = await analyseJobDescription(input);

    expect(result.success).toBe(false);

    expect(JSON.stringify(result))
      .not.toContain("test-secret");
  });
});
