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
  analyseCV,
} from "@/lib/ai/cv-analysis/generate";

import type { CVAnalysis } from "@/lib/ai/cv-analysis/schema";
import { cvProviderSchema } from "@/lib/ai/cv-analysis/provider-schema";

import {
  CV_ANALYSIS_SYSTEM_PROMPT,
} from "@/lib/ai/cv-analysis/prompt";

const input = {
  cvText:
    "Computer Science graduate with experience developing React and TypeScript applications using PostgreSQL and REST APIs.",
  jobTitle: "Graduate Developer",
  jobDescription:
    "We are hiring a graduate developer in London. Candidates should have knowledge of React, TypeScript, SQL and REST APIs.",
  consent: true as const,
};

const analysis: CVAnalysis = {
  professionalSummary: "Computer Science graduate.",
  experienceLevel: "Graduate",
  technicalSkills: ["React", "TypeScript"],
  softSkills: ["Communication"],
  education: ["Computer Science degree"],
  workExperience: [],
  projects: ["Job application tracker"],
  certifications: [],
  strengths: ["Frontend development"],
  improvementAreas: ["Software testing"],
  missingInformation: [],
  formattingRecommendations: ["Use concise bullet points."],
  suggestedSummary: "Graduate software developer.",
  jobMatch: {
    targetRole: "Graduate Developer",
    summary: "Relevant technical skills.",
    requirements: [
      {
        requirement: "React",
        priority: "Essential",
        category: "Technical skill",
        status: "Matched",
        evidence: "React listed in technical skills.",
        recommendation: "Continue practising React.",
      },
    ],
    preparationSteps: ["Practise React interview questions."],
  },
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

describe("CV analysis generation service", () => {
  it("returns validated structured analysis", async () => {
    const result = await analyseCV(input);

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
    const result = await analyseCV(input);

    expect(result.success).toBe(true);

    if (result.success) {
      expect(result.durationMs).toBeGreaterThanOrEqual(0);
    }
  });

  it("uses the structured output schema", async () => {
    await analyseCV(input);

    expect(mocks.object).toHaveBeenCalledWith({
      schema: cvProviderSchema,
    });
  });

  it("uses the configured model and generation limits", async () => {
    await analyseCV(input);

    expect(mocks.generateText).toHaveBeenCalledWith(
      expect.objectContaining({
        model: "mock-model",
        system: CV_ANALYSIS_SYSTEM_PROMPT,
        output: "structured-output",
        maxOutputTokens: 8192,
        maxRetries: 0,
        abortSignal: expect.any(AbortSignal),
      })
    );
  });

  it("rejects invalid input before contacting the provider", async () => {
    const result = await analyseCV({
      ...input,
      cvText: "Too short",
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

    await analyseCV({
      ...input,
      cvText: input.cvText + " " + marker,
    });

    const options =
      mocks.generateText.mock.calls[0][0];

    expect(options.prompt).toContain(marker);
    expect(options.system).not.toContain(marker);
  });

  it("rejects invalid structured output", async () => {
    mocks.generateText.mockResolvedValue({
      output: {
        professionalSummary: "Incomplete analysis",
      },
      usage: {},
    });

    const result = await analyseCV(input);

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

    const result = await analyseCV(input);

    expect(result.success).toBe(false);
  });

  it("handles unavailable token usage", async () => {
    mocks.generateText.mockResolvedValue({
      output: analysis,
      usage: {},
    });

    const result = await analyseCV(input);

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

    await analyseCV(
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

    const result = await analyseCV(input);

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

    const result = await analyseCV(input);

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

    const result = await analyseCV(input);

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

    const result = await analyseCV(input);

    expect(result).toMatchObject({
      success: false,
      code: "PROVIDER_UNAVAILABLE",
    });
  });

  it("does not expose internal provider errors", async () => {
    mocks.generateText.mockRejectedValue(
      new Error("Private credential: test-secret")
    );

    const result = await analyseCV(input);

    expect(result.success).toBe(false);

    expect(JSON.stringify(result))
      .not.toContain("test-secret");
  });
});

describe("CV-specific generation safeguards", () => {
  it("removes job comparison when no job description is supplied", async () => {
    const result = await analyseCV({
      cvText: input.cvText,
      consent: true,
    });

    expect(result.success).toBe(true);

    if (result.success) {
      expect(result.analysis.jobMatch).toBeNull();
    }
  });

  it("rejects a missing requested job comparison", async () => {
    mocks.generateText.mockResolvedValue({
      output: {
        ...analysis,
        jobMatch: null,
      },
      usage: {},
    });

    const result = await analyseCV(input);

    expect(result).toMatchObject({
      success: false,
      code: "UNKNOWN_ERROR",
    });
  });

  it("retains strict validation after provider schema simplification", async () => {
    mocks.generateText.mockResolvedValue({
      output: {
        ...analysis,
        technicalSkills: Array(31).fill("React"),
      },
      usage: {},
    });

    const result = await analyseCV(input);

    expect(result.success).toBe(false);
  });

  it("rejects inconsistent requirement evidence", async () => {
    mocks.generateText.mockResolvedValue({
      output: {
        ...analysis,
        jobMatch: {
          ...analysis.jobMatch,
          requirements: [{
            requirement: "React",
            priority: "Essential",
            category: "Technical skill",
            status: "Matched",
            evidence: null,
            recommendation: "Practise React.",
          }],
        },
      },
      usage: {},
    });

    const result = await analyseCV(input);

    expect(result.success).toBe(false);
  });

  it("does not contact the provider for an already aborted request", async () => {
    const controller = new AbortController();
    controller.abort();

    const result = await analyseCV(
      input,
      controller.signal
    );

    expect(result.success).toBe(false);
    expect(mocks.generateText).not.toHaveBeenCalled();
  });
});
