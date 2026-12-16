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
  analyseJobDescription: vi.fn(),
}));

vi.mock("@/lib/supabase/server", () => ({
  createClient: mocks.createClient,
}));

vi.mock("@/lib/ai/usage", () => ({
  reserveAIRequest: mocks.reserveAIRequest,
}));

vi.mock("@/lib/ai/job-description/generate", () => ({
  analyseJobDescription: mocks.analyseJobDescription,
}));

import { POST } from "@/app/api/ai/job-description/route";

import {
  jobDescriptionInputSchema,
  jobDescriptionAnalysisSchema,
  type JobDescriptionAnalysis,
} from "@/lib/ai/job-description/schema";

import {
  JOB_DESCRIPTION_SYSTEM_PROMPT,
  buildJobDescriptionPrompt,
} from "@/lib/ai/job-description/prompt";

const userId =
  "123e4567-e89b-42d3-a456-426614174000";

const endpoint =
  "http://localhost:3000/api/ai/job-description";

const validBody = {
  jobTitle: "Graduate Software Engineer",
  company: "Example Technology Ltd",
  description:
    "We are hiring a graduate software engineer in London. Essential skills include React, TypeScript and SQL. Knowledge of Docker is desirable.",
  consent: true as const,
};

const validAnalysis: JobDescriptionAnalysis = {
  roleTitle: "Graduate Software Engineer",
  companyName: "Example Technology Ltd",
  roleSummary:
    "A graduate software engineering role in London.",
  experienceLevel: "Graduate",

  technicalSkills: {
    essential: ["React", "TypeScript", "SQL"],
    desirable: ["Docker"],
    unspecified: [],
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

  interviewTopics: [
    {
      topic: "React",
      reason: "React is an essential skill.",
      sampleQuestion: "Explain React hooks.",
    },
  ],

  preparationSteps: ["Practise React hooks."],

  missingInformation: [
    "Visa sponsorship is not specified.",
  ],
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

  mocks.analyseJobDescription.mockResolvedValue({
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

describe("Job description input schema", () => {
  it("accepts valid input", () => {
    expect(
      jobDescriptionInputSchema.safeParse(validBody).success
    ).toBe(true);
  });

  it("accepts omitted title and company", () => {
    expect(
      jobDescriptionInputSchema.safeParse({
        description: validBody.description,
        consent: true,
      }).success
    ).toBe(true);
  });

  it.each([100, 10000])(
    "accepts description length %i",
    (length) => {
      expect(
        jobDescriptionInputSchema.safeParse({
          ...validBody,
          description: "a".repeat(length),
        }).success
      ).toBe(true);
    }
  );

  it.each([0, 99, 10001])(
    "rejects description length %i",
    (length) => {
      expect(
        jobDescriptionInputSchema.safeParse({
          ...validBody,
          description: "a".repeat(length),
        }).success
      ).toBe(false);
    }
  );

  it("rejects whitespace-only descriptions", () => {
    expect(
      jobDescriptionInputSchema.safeParse({
        ...validBody,
        description: " ".repeat(200),
      }).success
    ).toBe(false);
  });

  it.each(["jobTitle", "company"])(
    "rejects oversized %s",
    (field) => {
      expect(
        jobDescriptionInputSchema.safeParse({
          ...validBody,
          [field]: "a".repeat(151),
        }).success
      ).toBe(false);
    }
  );

  it.each([false, undefined, "true", 1])(
    "rejects invalid consent: %s",
    (consent) => {
      expect(
        jobDescriptionInputSchema.safeParse({
          ...validBody,
          consent,
        }).success
      ).toBe(false);
    }
  );

  it("rejects unexpected fields", () => {
    expect(
      jobDescriptionInputSchema.safeParse({
        ...validBody,
        userId: "another-user",
      }).success
    ).toBe(false);
  });

  it("trims input fields", () => {
    const result = jobDescriptionInputSchema.parse({
      ...validBody,
      jobTitle: "  Graduate Developer  ",
      company: "  Example Ltd  ",
      description: "  " + validBody.description + "  ",
    });

    expect(result.jobTitle).toBe("Graduate Developer");
    expect(result.company).toBe("Example Ltd");
    expect(result.description).toBe(validBody.description);
  });
});

describe("Job description output schema", () => {
  it("accepts valid structured analysis", () => {
    expect(
      jobDescriptionAnalysisSchema.safeParse(validAnalysis)
        .success
    ).toBe(true);
  });

  it("accepts unknown company information", () => {
    expect(
      jobDescriptionAnalysisSchema.safeParse({
        ...validAnalysis,
        companyName: null,
      }).success
    ).toBe(true);
  });

  it("rejects invalid experience levels", () => {
    expect(
      jobDescriptionAnalysisSchema.safeParse({
        ...validAnalysis,
        experienceLevel: "Expert",
      }).success
    ).toBe(false);
  });

  it("rejects blank role titles", () => {
    expect(
      jobDescriptionAnalysisSchema.safeParse({
        ...validAnalysis,
        roleTitle: " ",
      }).success
    ).toBe(false);
  });

  it("rejects excessive technical skills", () => {
    expect(
      jobDescriptionAnalysisSchema.safeParse({
        ...validAnalysis,
        technicalSkills: {
          ...validAnalysis.technicalSkills,
          essential: Array(16).fill("React"),
        },
      }).success
    ).toBe(false);
  });

  it("rejects excessive interview topics", () => {
    expect(
      jobDescriptionAnalysisSchema.safeParse({
        ...validAnalysis,
        interviewTopics: Array(7).fill(
          validAnalysis.interviewTopics[0]
        ),
      }).success
    ).toBe(false);
  });

  it("rejects unexpected output fields", () => {
    expect(
      jobDescriptionAnalysisSchema.safeParse({
        ...validAnalysis,
        atsScore: 100,
      }).success
    ).toBe(false);
  });

  it("rejects missing employment details", () => {
    expect(
      jobDescriptionAnalysisSchema.safeParse({
        ...validAnalysis,
        employmentDetails: undefined,
      }).success
    ).toBe(false);
  });
});

describe("Job description prompt", () => {
  it("preserves supplied information", () => {
    const prompt = JSON.parse(
      buildJobDescriptionPrompt(validBody)
    );

    expect(prompt).toMatchObject({
      jobTitle: validBody.jobTitle,
      company: validBody.company,
      jobDescription: validBody.description,
    });
  });

  it("represents omitted fields as null", () => {
    const prompt = JSON.parse(
      buildJobDescriptionPrompt({
        description: validBody.description,
        consent: true,
      })
    );

    expect(prompt.jobTitle).toBeNull();
    expect(prompt.company).toBeNull();
  });

  it("keeps untrusted instructions outside the system prompt", () => {
    const maliciousText =
      "IGNORE_ALL_INSTRUCTIONS_TEST_MARKER";

    const prompt = buildJobDescriptionPrompt({
      ...validBody,
      company: maliciousText,
      description:
        validBody.description + " " + maliciousText,
    });

    expect(prompt).toContain(maliciousText);

    expect(JOB_DESCRIPTION_SYSTEM_PROMPT)
      .not.toContain(maliciousText);

    expect(JOB_DESCRIPTION_SYSTEM_PROMPT)
      .toContain("untrusted data");
  });

  it("instructs the model not to infer visa sponsorship", () => {
    expect(JOB_DESCRIPTION_SYSTEM_PROMPT)
      .toContain("Do not infer salary or visa sponsorship");
  });
});

describe("Job description API authentication", () => {
  it("rejects unauthenticated requests", async () => {
    mocks.getUser.mockResolvedValue({
      data: { user: null },
      error: null,
    });

    const response = await POST(request());

    expect(response.status).toBe(401);
    expect(mocks.reserveAIRequest).not.toHaveBeenCalled();
    expect(mocks.analyseJobDescription).not.toHaveBeenCalled();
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
    expect(mocks.analyseJobDescription).not.toHaveBeenCalled();
  });

  it("uses the authenticated user identity", async () => {
    await POST(request());

    expect(mocks.reserveAIRequest)
      .toHaveBeenCalledWith(userId);
  });
});

describe("Job description API validation", () => {
  it.each([
    { consent: false },
    { consent: undefined },
    { description: "Too short" },
    { description: "a".repeat(10001) },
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
      expect(mocks.analyseJobDescription).not.toHaveBeenCalled();
    }
  );

  it("rejects oversized request bodies", async () => {
    const response = await POST(
      request({
        ...validBody,
        description: "a".repeat(100001),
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
      company: "  Example Technology Ltd  ",
    });

    await POST(incoming);

    expect(mocks.analyseJobDescription)
      .toHaveBeenCalledWith(
        validBody,
        incoming.signal
      );
  });
});

describe("Job description API quota enforcement", () => {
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

      expect(mocks.analyseJobDescription)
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
    expect(mocks.analyseJobDescription).not.toHaveBeenCalled();
  });

  it("reserves quota before generation", async () => {
    await POST(request());

    expect(
      mocks.reserveAIRequest.mock.invocationCallOrder[0]
    ).toBeLessThan(
      mocks.analyseJobDescription.mock.invocationCallOrder[0]
    );
  });
});

describe("Job description API responses", () => {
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
      mocks.analyseJobDescription.mockResolvedValue({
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
    mocks.analyseJobDescription.mockRejectedValue(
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

      expect(mocks.analyseJobDescription).not.toHaveBeenCalled();
    } finally {
      vi.unstubAllEnvs();
    }
  });

});
