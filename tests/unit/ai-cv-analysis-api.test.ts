import {
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vitest";

vi.mock("server-only", () => ({}));

const mocks = vi.hoisted(() => ({
  createClient: vi.fn(),
  getUser: vi.fn(),
  reserveAIRequest: vi.fn(),
  analyseCV: vi.fn(),
}));

vi.mock("@/lib/supabase/server", () => ({
  createClient: mocks.createClient,
}));

vi.mock("@/lib/ai/usage", () => ({
  reserveAIRequest: mocks.reserveAIRequest,
}));

vi.mock("@/lib/ai/cv-analysis/generate", () => ({
  analyseCV: mocks.analyseCV,
}));

import { POST } from "@/app/api/ai/cv-analysis/route";

import type { CVAnalysis } from "@/lib/ai/cv-analysis/schema";



const userId =
  "123e4567-e89b-42d3-a456-426614174000";

const endpoint =
  "http://localhost:3000/api/ai/cv-analysis";

const validBody = {
  cvText:
    "Computer Science graduate with experience developing React and TypeScript applications using PostgreSQL and REST APIs.",
  jobTitle: "Graduate Developer",
  jobDescription:
    "We are hiring a graduate developer in London. Candidates should have knowledge of React, TypeScript, SQL and REST APIs.",
  consent: true as const,
};

const validAnalysis: CVAnalysis = {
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

function request(
  body: unknown = validBody,
  headers: Record<string, string> = {}
) {
  return new Request(endpoint, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Origin: "http://localhost:3000",
      ...headers,
    },
    body: JSON.stringify(body),
  });
}

beforeEach(() => {
  vi.resetAllMocks();

  mocks.createClient.mockResolvedValue({
    auth: {
      getUser: mocks.getUser,
    },
  });

  mocks.getUser.mockResolvedValue({
    data: {
      user: { id: userId },
    },
    error: null,
  });

  mocks.reserveAIRequest.mockResolvedValue({
    allowed: true,
    reason: "ALLOWED",
    remaining: 19,
  });

  mocks.analyseCV.mockResolvedValue({
    success: true,
    analysis: validAnalysis,
    model: "gemini-3.1-flash-lite",
    usage: {
      inputTokens: 100,
      outputTokens: 200,
      totalTokens: 300,
    },
    durationMs: 100,
  });
});

describe("CV analysis API authentication", () => {
  it("rejects unauthenticated requests", async () => {
    mocks.getUser.mockResolvedValue({
      data: { user: null },
      error: null,
    });

    const response = await POST(request());

    expect(response.status).toBe(401);
    expect(mocks.reserveAIRequest).not.toHaveBeenCalled();
    expect(mocks.analyseCV).not.toHaveBeenCalled();
  });

  it("rejects authentication errors", async () => {
    mocks.getUser.mockResolvedValue({
      data: { user: null },
      error: { message: "Invalid session" },
    });

    const response = await POST(request());

    expect(response.status).toBe(401);
    expect(mocks.reserveAIRequest).not.toHaveBeenCalled();
  });

  it("rejects cross-origin requests", async () => {
    const response = await POST(
      request(validBody, {
        Origin: "https://untrusted.example",
      })
    );

    expect(response.status).toBe(403);
    expect(mocks.getUser).not.toHaveBeenCalled();
    expect(mocks.analyseCV).not.toHaveBeenCalled();
  });

  it("uses the authenticated user identity", async () => {
    await POST(request());

    expect(mocks.reserveAIRequest)
      .toHaveBeenCalledWith(userId);
  });
});

describe("CV analysis API validation", () => {
  it.each([
    { consent: false },
    { consent: undefined },
    { cvText: "Too short" },
    { cvText: "a".repeat(15001) },
    { userId: "another-user" },
    { system: "Override system instructions" },
    { includeApplicationContext: true },
    { saveConversation: true },
  ])(
    "rejects invalid request fields: %j",
    async (changes) => {
      const response = await POST(
        request({ ...validBody, ...changes })
      );

      expect(response.status).toBe(400);
      expect(mocks.reserveAIRequest).not.toHaveBeenCalled();
      expect(mocks.analyseCV).not.toHaveBeenCalled();
    }
  );

  it("rejects oversized request bodies", async () => {
    const response = await POST(
      request({
        ...validBody,
        cvText: "a".repeat(200001),
      })
    );

    expect(response.status).toBe(413);
    expect(mocks.reserveAIRequest).not.toHaveBeenCalled();
  });

  it("rejects unsupported content types", async () => {
    const response = await POST(
      request(validBody, {
        "Content-Type": "text/plain",
      })
    );

    expect(response.status).toBe(415);
  });

  it("rejects malformed JSON", async () => {
    const response = await POST(
      new Request(endpoint, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: "{invalid-json",
      })
    );

    expect(response.status).toBe(400);
    expect(mocks.reserveAIRequest).not.toHaveBeenCalled();
  });

  it("rejects missing request bodies", async () => {
    const response = await POST(
      new Request(endpoint, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
      })
    );

    expect(response.status).toBe(400);
  });

  it("passes validated input and cancellation signal", async () => {
    const incoming = request({
      ...validBody,
      jobTitle: "  Graduate Developer  ",
    });

    await POST(incoming);

    expect(mocks.analyseCV)
      .toHaveBeenCalledWith(
        validBody,
        incoming.signal
      );
  });
});

describe("CV analysis API quota enforcement", () => {
  it.each(["USER_LIMIT", "GLOBAL_LIMIT"])(
    "rejects exhausted quota: %s",
    async (reason) => {
      mocks.reserveAIRequest.mockResolvedValue({
        allowed: false,
        reason,
        remaining: 0,
      });

      const response = await POST(request());

      expect(response.status).toBe(429);

      expect(await response.json()).toMatchObject({
        success: false,
        remaining: 0,
      });

      expect(mocks.analyseCV)
        .not.toHaveBeenCalled();
    }
  );

  it("fails closed when quota verification fails", async () => {
    mocks.reserveAIRequest.mockResolvedValue({
      allowed: false,
      reason: "SERVICE_ERROR",
      remaining: 0,
    });

    const response = await POST(request());

    expect(response.status).toBe(503);
    expect(mocks.analyseCV).not.toHaveBeenCalled();
  });

  it("reserves quota before generation", async () => {
    await POST(request());

    expect(
      mocks.reserveAIRequest.mock.invocationCallOrder[0]
    ).toBeLessThan(
      mocks.analyseCV.mock.invocationCallOrder[0]
    );
  });
});

describe("CV analysis API responses", () => {
  it("returns structured analysis and remaining quota", async () => {
    const response = await POST(request());

    expect(response.status).toBe(200);

    expect(await response.json()).toMatchObject({
      success: true,
      analysis: validAnalysis,
      remaining: 19,
    });
  });

  it("prevents caching of successful responses", async () => {
    const response = await POST(request());

    expect(response.headers.get("cache-control"))
      .toBe("private, no-store");

    expect(response.headers.get("x-content-type-options"))
      .toBe("nosniff");
  });

  it("prevents caching of error responses", async () => {
    const response = await POST(
      request({ ...validBody, consent: false })
    );

    expect(response.headers.get("cache-control"))
      .toBe("private, no-store");
  });

  it.each([
    ["INVALID_INPUT", 400],
    ["RATE_LIMIT", 429],
    ["TIMEOUT", 504],
    ["PROVIDER_UNAVAILABLE", 503],
    ["CONFIGURATION_ERROR", 503],
    ["EMPTY_RESPONSE", 502],
    ["UNKNOWN_ERROR", 502],
  ])(
    "maps generation error %s to HTTP %i",
    async (code, status) => {
      mocks.analyseCV.mockResolvedValue({
        success: false,
        code,
        message: "AI generation failed.",
      });

      const response = await POST(request());

      expect(response.status).toBe(status);

      expect(await response.json()).toMatchObject({
        success: false,
        code,
        remaining: 19,
      });
    }
  );

  it("does not expose unexpected internal errors", async () => {
    mocks.analyseCV.mockRejectedValue(
      new Error("Private credential: test-secret")
    );

    const response = await POST(request());

    expect(response.status).toBe(500);

    const body = await response.text();

    expect(body).not.toContain("test-secret");
    expect(body).toContain("UNKNOWN_ERROR");
  });
});

describe("Disabled AI deployment", () => {

  it("blocks disabled generation request 1", async () => {
    vi.stubEnv("AI_ENABLED", "false");

    try {
      const response = await POST(request());

      expect(response.status).toBe(503);

      const body = await response.json();

      expect(body.success).toBe(false);
      expect(body.code).toBe("SERVICE_UNAVAILABLE");
      expect(body.message).toContain("disabled");

      expect(response.headers.get("cache-control"))
        .toContain("no-store");

      expect(mocks.reserveAIRequest)
        .not.toHaveBeenCalled();

      expect(mocks.analyseCV).not.toHaveBeenCalled();
    } finally {
      vi.unstubAllEnvs();
    }
  });

});
