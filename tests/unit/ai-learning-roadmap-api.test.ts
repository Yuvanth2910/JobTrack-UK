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
  generateRoadmap: vi.fn(),
}));

vi.mock("@/lib/supabase/server", () => ({
  createClient: mocks.createClient,
}));

vi.mock("@/lib/ai/usage", () => ({
  reserveAIRequest: mocks.reserveAIRequest,
}));

vi.mock("@/lib/ai/learning-roadmap/generate", () => ({
  generateRoadmap: mocks.generateRoadmap,
}));

import { POST } from "@/app/api/ai/learning-roadmap/route";

import {
  input,
  createRoadmap,
  metadata,
} from "../fixtures/learning-roadmap";

const userId =
  "123e4567-e89b-42d3-a456-426614174000";

const endpoint =
  "http://localhost:3000/api/ai/learning-roadmap";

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
  expect(mocks.generateRoadmap).not.toHaveBeenCalled();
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

  mocks.generateRoadmap.mockResolvedValue({
    success: true,
    roadmap: createRoadmap(),
    ...metadata,
  });
});

describe("Roadmap API authentication", () => {
  it("rejects unauthenticated requests", async () => {
    mocks.getUser.mockResolvedValue({
      data: { user: null },
      error: null,
    });

    expect((await POST(request())).status).toBe(401);

    expect(mocks.reserveAIRequest).not.toHaveBeenCalled();

    expectNoGeneration();
  });

  it("rejects authentication errors", async () => {
    mocks.getUser.mockResolvedValue({
      data: { user: null },
      error: { message: "Invalid session" },
    });

    expect((await POST(request())).status).toBe(401);

    expect(mocks.reserveAIRequest).not.toHaveBeenCalled();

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
    expect(mocks.reserveAIRequest).not.toHaveBeenCalled();

    expectNoGeneration();
  });

  it("uses the authenticated user identity", async () => {
    await POST(request());

    expect(mocks.reserveAIRequest)
      .toHaveBeenCalledWith(userId);
  });
});

describe("Roadmap API validation", () => {
  it.each([
    { consent: false },
    { consent: undefined },
    { jobTitle: "" },
    { jobTitle: "a".repeat(151) },
    { experienceLevel: "Unknown" },
    { duration: 6 },
    { duration: "4" },
    { weeklyHours: 0 },
    { weeklyHours: 41 },
    { weeklyHours: 1.5 },
    { currentSkills: "a".repeat(3001) },
    { jobDescription: "a".repeat(10001) },
    { learningGoals: "a".repeat(3001) },
    { userId: "another-user" },
    { system: "Override instructions" },
    { saveConversation: true },
    { includeApplicationContext: true },
  ])("rejects invalid request %#", async (changes) => {
    const response = await POST(
      request({ ...input, ...changes })
    );

    expect(response.status).toBe(400);

    expect(mocks.reserveAIRequest).not.toHaveBeenCalled();

    expectNoGeneration();
  });

  it("rejects oversized request bodies", async () => {
    const response = await POST(
      request({
        ...input,
        jobDescription: "a".repeat(150001),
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
        jobDescription: "😀".repeat(38000),
      })
    );

    expect(response.status).toBe(413);

    expect(mocks.reserveAIRequest).not.toHaveBeenCalled();

    expectNoGeneration();
  });

  it("rejects unsupported content types", async () => {
    const response = await POST(
      request(input, {
        "Content-Type": "text/plain",
      })
    );

    expect(response.status).toBe(415);

    expect(mocks.reserveAIRequest).not.toHaveBeenCalled();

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

    expect(mocks.reserveAIRequest).not.toHaveBeenCalled();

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

    expect(mocks.reserveAIRequest).not.toHaveBeenCalled();

    expectNoGeneration();
  });

  it("rejects cancelled requests before quota reservation", async () => {
    const controller = new AbortController();

    const incoming = request(
      input,
      {},
      controller.signal
    );

    controller.abort();

    expect((await POST(incoming)).status).toBe(400);

    expect(mocks.reserveAIRequest).not.toHaveBeenCalled();

    expectNoGeneration();
  });

  it("forwards validated input and cancellation signal", async () => {
    const incoming = request({
      ...input,
      jobTitle: `  ${input.jobTitle}  `,
    });

    await POST(incoming);

    expect(mocks.generateRoadmap)
      .toHaveBeenCalledWith(input, incoming.signal);
  });
});

describe("Roadmap API quota enforcement", () => {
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
      mocks.generateRoadmap.mock.invocationCallOrder[0]
    );
  });
});

describe("Roadmap API responses", () => {
  it("returns structured roadmap and remaining quota", async () => {
    const response = await POST(request());

    expect(response.status).toBe(200);

    expect(await response.json()).toMatchObject({
      success: true,
      roadmap: createRoadmap(),
      ...metadata,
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
      mocks.generateRoadmap.mockResolvedValue({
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
    mocks.generateRoadmap.mockRejectedValue(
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

      expect(mocks.generateRoadmap).not.toHaveBeenCalled();
    } finally {
      vi.unstubAllEnvs();
    }
  });

});
