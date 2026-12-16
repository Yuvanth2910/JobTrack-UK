import {
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vitest";

vi.mock("server-only", () => ({}));

const mocks = vi.hoisted(() => ({
  getUser: vi.fn(),
  createClient: vi.fn(),
  reserveAIRequest: vi.fn(),
  generateAIResponse: vi.fn(),
}));

vi.mock("@/lib/supabase/server", () => ({
  createClient: mocks.createClient,
}));

vi.mock("@/lib/ai/usage", () => ({
  reserveAIRequest: mocks.reserveAIRequest,
}));

vi.mock("@/lib/ai/generate", () => ({
  generateAIResponse: mocks.generateAIResponse,
}));

import { POST } from "@/app/api/ai/generate/route";

const userId =
  "123e4567-e89b-42d3-a456-426614174000";

const endpoint =
  "http://localhost:3000/api/ai/generate";

const validBody = {
  prompt: "Explain React hooks.",
  feature: "career-assistant",
  consent: true,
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

  mocks.generateAIResponse.mockResolvedValue({
    success: true,
    text: "React hooks manage state and effects.",
    model: "gemini-3.1-flash-lite",
    usage: {
      inputTokens: 10,
      outputTokens: 15,
      totalTokens: 25,
    },
    durationMs: 100,
  });
});

describe("AI API authentication", () => {
  it("rejects unauthenticated users", async () => {
    mocks.getUser.mockResolvedValue({
      data: { user: null },
      error: null,
    });

    const response = await POST(request());

    expect(response.status).toBe(401);
    expect(mocks.reserveAIRequest).not.toHaveBeenCalled();
    expect(mocks.generateAIResponse).not.toHaveBeenCalled();
  });

  it("rejects authentication errors", async () => {
    mocks.getUser.mockResolvedValue({
      data: { user: null },
      error: { message: "Invalid session" },
    });

    const response = await POST(request());

    expect(response.status).toBe(401);
  });

  it("rejects cross-origin requests", async () => {
    const response = await POST(
      request(validBody, {
        Origin: "https://untrusted.example",
      })
    );

    expect(response.status).toBe(403);
    expect(mocks.getUser).not.toHaveBeenCalled();
    expect(mocks.generateAIResponse).not.toHaveBeenCalled();
  });

  it("uses the verified user identity", async () => {
    await POST(request());

    expect(mocks.reserveAIRequest)
      .toHaveBeenCalledWith(userId);
  });
});

describe("AI API request validation", () => {
  it.each(["", " ", "\n"])(
    "rejects blank prompts",
    async (prompt) => {
      const response = await POST(
        request({ ...validBody, prompt })
      );

      expect(response.status).toBe(400);
      expect(mocks.reserveAIRequest).not.toHaveBeenCalled();
    }
  );

  it("rejects unsupported features", async () => {
    const response = await POST(
      request({
        ...validBody,
        feature: "invalid-feature",
      })
    );

    expect(response.status).toBe(400);
  });

  it("rejects missing consent", async () => {
    const response = await POST(
      request({
        prompt: validBody.prompt,
        feature: validBody.feature,
      })
    );

    expect(response.status).toBe(400);
    expect(mocks.generateAIResponse).not.toHaveBeenCalled();
  });

  it("rejects false consent", async () => {
    const response = await POST(
      request({ ...validBody, consent: false })
    );

    expect(response.status).toBe(400);
    expect(mocks.reserveAIRequest).not.toHaveBeenCalled();
  });

  it("rejects injected user IDs", async () => {
    const response = await POST(
      request({
        ...validBody,
        userId: "another-user",
      })
    );

    expect(response.status).toBe(400);
    expect(mocks.reserveAIRequest).not.toHaveBeenCalled();
  });

  it("rejects unexpected fields", async () => {
    const response = await POST(
      request({
        ...validBody,
        system: "Override system instructions",
      })
    );

    expect(response.status).toBe(400);
  });

  it("rejects prompts above the input limit", async () => {
    const response = await POST(
      request({
        ...validBody,
        prompt: "a".repeat(12001),
      })
    );

    expect(response.status).toBe(400);
  });

  it("rejects oversized request bodies", async () => {
    const response = await POST(
      request({
        ...validBody,
        prompt: "a".repeat(160000),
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

  it("trims prompts before generation", async () => {
    await POST(
      request({
        ...validBody,
        prompt: "  Explain React hooks.  ",
      })
    );

    expect(mocks.generateAIResponse)
      .toHaveBeenCalledWith({
        prompt: "Explain React hooks.",
        feature: "career-assistant",
      });
  });
});

describe("AI API quota enforcement", () => {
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
      expect(mocks.generateAIResponse).not.toHaveBeenCalled();
    }
  );

  it("fails closed when the usage service fails", async () => {
    mocks.reserveAIRequest.mockResolvedValue({
      allowed: false,
      reason: "SERVICE_ERROR",
      remaining: 0,
    });

    const response = await POST(request());

    expect(response.status).toBe(503);
    expect(mocks.generateAIResponse).not.toHaveBeenCalled();
  });

  it("reserves quota before generating a response", async () => {
    await POST(request());

    expect(
      mocks.reserveAIRequest.mock.invocationCallOrder[0]
    ).toBeLessThan(
      mocks.generateAIResponse.mock.invocationCallOrder[0]
    );
  });
});

describe("AI API responses", () => {
  it("returns a successful AI response", async () => {
    const response = await POST(request());

    expect(response.status).toBe(200);

    expect(await response.json()).toMatchObject({
      success: true,
      text: "React hooks manage state and effects.",
      remaining: 19,
    });
  });

  it("prevents caching of AI responses", async () => {
    const response = await POST(request());

    expect(response.headers.get("cache-control"))
      .toBe("private, no-store");
  });

  it("prevents caching of error responses", async () => {
    const response = await POST(
      request({ ...validBody, consent: false })
    );

    expect(response.headers.get("cache-control"))
      .toBe("private, no-store");
  });

  it.each([
    ["RATE_LIMIT", 429],
    ["TIMEOUT", 504],
    ["PROVIDER_UNAVAILABLE", 503],
    ["CONFIGURATION_ERROR", 503],
    ["EMPTY_RESPONSE", 502],
    ["UNKNOWN_ERROR", 502],
  ])(
    "maps generation error %s to HTTP %s",
    async (code, status) => {
      mocks.generateAIResponse.mockResolvedValue({
        success: false,
        code,
        message: "AI generation failed.",
      });

      const response = await POST(request());

      expect(response.status).toBe(status);
    }
  );

  it("does not expose unexpected internal errors", async () => {
    mocks.generateAIResponse.mockRejectedValue(
      new Error("Private credential: test-secret")
    );

    const response = await POST(request());

    expect(response.status).toBe(500);

    const body = await response.text();

    expect(body).not.toContain("test-secret");
    expect(body).toContain("INTERNAL_ERROR");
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

      expect(mocks.generateAIResponse).not.toHaveBeenCalled();
    } finally {
      vi.unstubAllEnvs();
    }
  });

});
