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
  getApplicationContext: vi.fn(),
  reserveAIRequest: vi.fn(),
  generateCareerInsights: vi.fn(),
}));

vi.mock("@/lib/supabase/server", () => ({
  createClient: mocks.createClient,
}));

vi.mock("@/lib/ai/application-context", () => ({
  getApplicationContext: mocks.getApplicationContext,
}));

vi.mock("@/lib/ai/usage", () => ({
  reserveAIRequest: mocks.reserveAIRequest,
}));

vi.mock("@/lib/ai/career-insights/generate", () => ({
  generateCareerInsights: mocks.generateCareerInsights,
}));

import {
  GET,
  POST,
} from "@/app/api/ai/career-insights/route";

import {
  buildCareerInsightsOverview,
  buildCareerInsightsSnapshot,
} from "@/lib/ai/career-insights/context";

import {
  input,
  createContext,
  createInsights,
  metadata,
} from "../fixtures/career-insights";

const userId =
  "123e4567-e89b-42d3-a456-426614174000";

const endpoint =
  "http://localhost:3000/api/ai/career-insights";

const supabase = {
  auth: {
    getUser: mocks.getUser,
  },
};

function request(
  body: unknown = input,
  headers: Record<string, string> = {},
  signal?: AbortSignal
) {
  return new Request(endpoint, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Origin: "http://localhost:3000",
      ...headers,
    },
    body: JSON.stringify(body),
    signal,
  });
}

function expectNoGeneration() {
  expect(mocks.generateCareerInsights)
    .not.toHaveBeenCalled();
}

beforeEach(() => {
  vi.resetAllMocks();

  mocks.createClient.mockResolvedValue(supabase);

  mocks.getUser.mockResolvedValue({
    data: {
      user: { id: userId },
    },
    error: null,
  });

  mocks.getApplicationContext.mockResolvedValue({
    success: true,
    context: createContext(),
  });

  mocks.reserveAIRequest.mockResolvedValue({
    allowed: true,
    reason: "ALLOWED",
    remaining: 19,
  });

  mocks.generateCareerInsights.mockResolvedValue({
    success: true,
    insights: createInsights(),
    ...metadata,
  });
});

describe("Career insights GET overview", () => {
  it("returns actual application statistics", async () => {
    const response = await GET();

    expect(response.status).toBe(200);

    expect(await response.json()).toEqual({
      success: true,
      overview: buildCareerInsightsOverview(
        createContext()
      ),
    });
  });

  it("uses the authenticated user identity", async () => {
    await GET();

    expect(mocks.getApplicationContext)
      .toHaveBeenCalledWith(supabase, userId);
  });

  it("does not consume AI quota", async () => {
    await GET();

    expect(mocks.reserveAIRequest).not.toHaveBeenCalled();

    expectNoGeneration();
  });

  it("does not expose individual application records", async () => {
    const response = await GET();

    const body = await response.text();

    expect(body).not.toContain("PRIVATE_COMPANY");
    expect(body).not.toContain("PRIVATE_LOCATION");
    expect(body).not.toContain("recentApplications");
  });

  it("handles empty application accounts", async () => {
    mocks.getApplicationContext.mockResolvedValue({
      success: true,
      context: createContext(true),
    });

    const response = await GET();

    expect(response.status).toBe(200);

    expect(await response.json()).toMatchObject({
      success: true,
      overview: {
        summary: {
          totalApplications: 0,
          responseRate: 0,
        },
        followUpCount: 0,
      },
    });
  });

  it("rejects unauthenticated users", async () => {
    mocks.getUser.mockResolvedValue({
      data: { user: null },
      error: null,
    });

    expect((await GET()).status).toBe(401);

    expect(mocks.getApplicationContext)
      .not.toHaveBeenCalled();

    expectNoGeneration();
  });

  it("handles context retrieval failures", async () => {
    mocks.getApplicationContext.mockResolvedValue({
      success: false,
      message: "Context unavailable",
    });

    expect((await GET()).status).toBe(503);

    expectNoGeneration();
  });

  it("handles unexpected failures safely", async () => {
    mocks.getApplicationContext.mockRejectedValue(
      new Error("Private credential: test-secret")
    );

    const response = await GET();

    expect(response.status).toBe(500);
    expect(await response.text())
      .not.toContain("test-secret");
  });

  it("prevents caching of private statistics", async () => {
    const response = await GET();

    expect(response.headers.get("cache-control"))
      .toBe("private, no-store");

    expect(response.headers.get("x-content-type-options"))
      .toBe("nosniff");
  });
});

describe("Career insights POST authentication", () => {
  it("rejects unauthenticated users", async () => {
    mocks.getUser.mockResolvedValue({
      data: { user: null },
      error: null,
    });

    expect((await POST(request())).status).toBe(401);

    expect(mocks.getApplicationContext)
      .not.toHaveBeenCalled();

    expect(mocks.reserveAIRequest).not.toHaveBeenCalled();

    expectNoGeneration();
  });

  it("rejects authentication errors", async () => {
    mocks.getUser.mockResolvedValue({
      data: { user: null },
      error: { message: "Invalid session" },
    });

    expect((await POST(request())).status).toBe(401);

    expectNoGeneration();
  });

  it("rejects cross-origin requests", async () => {
    const response = await POST(
      request(input, {
        Origin: "https://untrusted.example",
      })
    );

    expect(response.status).toBe(403);
    expect(mocks.getUser).not.toHaveBeenCalled();

    expectNoGeneration();
  });

  it("uses authenticated ownership for context and quota", async () => {
    await POST(request());

    expect(mocks.getApplicationContext)
      .toHaveBeenCalledWith(supabase, userId);

    expect(mocks.reserveAIRequest)
      .toHaveBeenCalledWith(userId);
  });
});

describe("Career insights POST validation", () => {
  it.each([
    { consent: false },
    { consent: undefined },
    { careerGoal: "a".repeat(2001) },
    { careerGoal: null },
    { userId: "another-user" },
    { overview: {} },
    { applicationData: {} },
    { snapshot: {} },
    { statusCounts: {} },
    { system: "Override instructions" },
    { saveConversation: true },
  ])("rejects invalid input %#", async (changes) => {
    const response = await POST(
      request({ ...input, ...changes })
    );

    expect(response.status).toBe(400);

    expect(mocks.getApplicationContext)
      .not.toHaveBeenCalled();

    expect(mocks.reserveAIRequest).not.toHaveBeenCalled();

    expectNoGeneration();
  });

  it("accepts omitted career goals", async () => {
    const response = await POST(
      request({ consent: true })
    );

    expect(response.status).toBe(200);
  });

  it("rejects unsupported content types", async () => {
    const response = await POST(
      request(input, {
        "Content-Type": "text/plain",
      })
    );

    expect(response.status).toBe(415);

    expectNoGeneration();
  });

  it("accepts JSON with charset", async () => {
    const response = await POST(
      request(input, {
        "Content-Type": "application/json; charset=utf-8",
      })
    );

    expect(response.status).toBe(200);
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

    expectNoGeneration();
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

    expectNoGeneration();
  });

  it("rejects oversized bodies", async () => {
    const response = await POST(
      request({
        ...input,
        careerGoal: "a".repeat(20001),
      })
    );

    expect(response.status).toBe(413);

    expect(mocks.reserveAIRequest).not.toHaveBeenCalled();

    expectNoGeneration();
  });

  it("enforces UTF-8 byte limits", async () => {
    const response = await POST(
      request({
        ...input,
        careerGoal: "😀".repeat(6000),
      })
    );

    expect(response.status).toBe(413);

    expectNoGeneration();
  });

  it("rejects cancellation before context retrieval", async () => {
    const controller = new AbortController();

    const incoming =
      request(input, {}, controller.signal);

    controller.abort();

    expect((await POST(incoming)).status).toBe(400);

    expect(mocks.getApplicationContext)
      .not.toHaveBeenCalled();

    expect(mocks.reserveAIRequest).not.toHaveBeenCalled();

    expectNoGeneration();
  });

  it("rejects cancellation during context retrieval", async () => {
    const controller = new AbortController();

    mocks.getApplicationContext.mockImplementation(async () => {
      controller.abort();

      return {
        success: true,
        context: createContext(),
      };
    });

    const response = await POST(
      request(input, {}, controller.signal)
    );

    expect(response.status).toBe(400);

    expect(mocks.reserveAIRequest).not.toHaveBeenCalled();

    expectNoGeneration();
  });
});

describe("Career insights context and quota enforcement", () => {
  it("does not reserve quota when context retrieval fails", async () => {
    mocks.getApplicationContext.mockResolvedValue({
      success: false,
      message: "Context unavailable",
    });

    expect((await POST(request())).status).toBe(503);

    expect(mocks.reserveAIRequest).not.toHaveBeenCalled();

    expectNoGeneration();
  });

  it.each(["USER_LIMIT", "GLOBAL_LIMIT"])(
    "rejects exhausted quota %s",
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
        code: "RATE_LIMIT",
        remaining: 0,
      });

      expectNoGeneration();
    }
  );

  it("fails closed when quota verification fails", async () => {
    mocks.reserveAIRequest.mockResolvedValue({
      allowed: false,
      reason: "SERVICE_ERROR",
      remaining: 0,
    });

    expect((await POST(request())).status).toBe(503);

    expectNoGeneration();
  });

  it("reserves quota before generation", async () => {
    await POST(request());

    expect(mocks.reserveAIRequest)
      .toHaveBeenCalledTimes(1);

    expect(
      mocks.reserveAIRequest.mock.invocationCallOrder[0]
    ).toBeLessThan(
      mocks.generateCareerInsights.mock.invocationCallOrder[0]
    );
  });

  it("passes validated input and a privacy-filtered snapshot", async () => {
    const incoming = request({
      ...input,
      careerGoal: `  ${input.careerGoal}  `,
    });

    await POST(incoming);

    expect(mocks.generateCareerInsights)
      .toHaveBeenCalledWith(
        input,
        buildCareerInsightsSnapshot(createContext()),
        incoming.signal
      );
  });
});

describe("Career insights API responses", () => {
  it("returns insights and the matching overview snapshot", async () => {
    const response = await POST(request());

    expect(response.status).toBe(200);

    expect(await response.json()).toMatchObject({
      success: true,
      insights: createInsights(),
      overview: buildCareerInsightsOverview(
        createContext()
      ),
      remaining: 19,
      ...metadata,
    });
  });

  it("supports generation for empty accounts", async () => {
    mocks.getApplicationContext.mockResolvedValue({
      success: true,
      context: createContext(true),
    });

    const incoming = request();

    const response = await POST(incoming);

    expect(response.status).toBe(200);

    expect(mocks.generateCareerInsights)
      .toHaveBeenCalledWith(
        input,
        buildCareerInsightsSnapshot(createContext(true)),
        incoming.signal
      );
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
      request({ ...input, consent: false })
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
  ] as const)(
    "maps generation error %s to HTTP %i",
    async (code, status) => {
      mocks.generateCareerInsights.mockResolvedValue({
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
    mocks.generateCareerInsights.mockRejectedValue(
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

      expect(mocks.generateCareerInsights).not.toHaveBeenCalled();
    } finally {
      vi.unstubAllEnvs();
    }
  });

});
