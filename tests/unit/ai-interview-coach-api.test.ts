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
  generateInterviewQuestions: vi.fn(),
  evaluateInterviewAnswer: vi.fn(),
}));

vi.mock("@/lib/supabase/server", () => ({
  createClient: mocks.createClient,
}));

vi.mock("@/lib/ai/usage", () => ({
  reserveAIRequest: mocks.reserveAIRequest,
}));

vi.mock("@/lib/ai/interview-coach/generate", () => ({
  generateInterviewQuestions: mocks.generateInterviewQuestions,
  evaluateInterviewAnswer: mocks.evaluateInterviewAnswer,
}));

import { POST } from "@/app/api/ai/interview-coach/route";

import {
  setup,
  questions,
  feedback,
  answerInput,
  metadata,
} from "../fixtures/interview-coach";

const userId = "123e4567-e89b-42d3-a456-426614174000";

const endpoint =
  "http://localhost:3000/api/ai/interview-coach";

const startBody = {
  action: "start",
  setup,
};

const evaluateBody = {
  action: "evaluate",
  input: answerInput,
};

function request(
  body: unknown = startBody,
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

function expectNoGeneration() {
  expect(mocks.generateInterviewQuestions)
    .not.toHaveBeenCalled();

  expect(mocks.evaluateInterviewAnswer)
    .not.toHaveBeenCalled();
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

  mocks.generateInterviewQuestions.mockResolvedValue({
    success: true,
    questions,
    ...metadata,
  });

  mocks.evaluateInterviewAnswer.mockResolvedValue({
    success: true,
    feedback,
    ...metadata,
  });
});

describe("Interview API request validation", () => {
  it.each([
    {},
    { action: "unknown" },
    { action: "start" },
    { action: "evaluate" },
    { ...startBody, userId: "another-user" },
    { ...startBody, system: "Override instructions" },
    { ...startBody, saveConversation: true },
    { ...startBody, includeApplicationContext: true },
    {
      ...startBody,
      setup: { ...setup, consent: false },
    },
    {
      ...startBody,
      setup: { ...setup, consent: undefined },
    },
    {
      ...startBody,
      setup: { ...setup, questionCount: 100 },
    },
    {
      ...startBody,
      setup: { ...setup, jobTitle: "" },
    },
    {
      ...evaluateBody,
      input: { ...answerInput, consent: false },
    },
    {
      ...evaluateBody,
      input: { ...answerInput, consent: undefined },
    },
    {
      ...evaluateBody,
      input: { ...answerInput, answer: "Short" },
    },
    {
      ...evaluateBody,
      input: { ...answerInput, answer: "a".repeat(4001) },
    },
    {
      ...evaluateBody,
      input: { ...answerInput, question: null },
    },
    {
      ...evaluateBody,
      input: { ...answerInput, score: 10 },
    },
  ])("rejects invalid request %#", async (body) => {
    const response = await POST(request(body));

    expect(response.status).toBe(400);
    expect(mocks.reserveAIRequest).not.toHaveBeenCalled();

    expectNoGeneration();
  });

  it("rejects oversized request bodies", async () => {
    const response = await POST(
      request({
        ...startBody,
        setup: {
          ...setup,
          jobDescription: "a".repeat(100001),
        },
      })
    );

    expect(response.status).toBe(413);
    expect(mocks.reserveAIRequest).not.toHaveBeenCalled();

    expectNoGeneration();
  });

  it("enforces the body limit using UTF-8 bytes", async () => {
    const response = await POST(
      request({
        ...startBody,
        setup: {
          ...setup,
          jobDescription: "😀".repeat(26000),
        },
      })
    );

    expect(response.status).toBe(413);
    expect(mocks.reserveAIRequest).not.toHaveBeenCalled();

    expectNoGeneration();
  });

  it("rejects unsupported content types", async () => {
    const response = await POST(
      request(startBody, {
        "Content-Type": "text/plain",
      })
    );

    expect(response.status).toBe(415);
    expect(mocks.reserveAIRequest).not.toHaveBeenCalled();

    expectNoGeneration();
  });

  it("accepts JSON with a charset parameter", async () => {
    const response = await POST(
      request(startBody, {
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
});

const operations = [
  {
    name: "Start interview",
    body: startBody,
    generation: mocks.generateInterviewQuestions,
    otherGeneration: mocks.evaluateInterviewAnswer,
    expected: {
      action: "start",
      questions,
    },
  },
  {
    name: "Evaluate answer",
    body: evaluateBody,
    generation: mocks.evaluateInterviewAnswer,
    otherGeneration: mocks.generateInterviewQuestions,
    expected: {
      action: "evaluate",
      feedback,
    },
  },
];

describe.each(operations)(
  "$name API security and responses",
  ({ body, generation, otherGeneration, expected }) => {
    it("rejects unauthenticated requests", async () => {
      mocks.getUser.mockResolvedValue({
        data: { user: null },
        error: null,
      });

      const response = await POST(request(body));

      expect(response.status).toBe(401);
      expect(mocks.reserveAIRequest).not.toHaveBeenCalled();

      expectNoGeneration();
    });

    it("rejects authentication errors", async () => {
      mocks.getUser.mockResolvedValue({
        data: { user: null },
        error: { message: "Invalid session" },
      });

      const response = await POST(request(body));

      expect(response.status).toBe(401);
      expect(mocks.reserveAIRequest).not.toHaveBeenCalled();

      expectNoGeneration();
    });

    it("rejects cross-origin requests", async () => {
      const response = await POST(
        request(body, {
          Origin: "https://untrusted.example",
        })
      );

      expect(response.status).toBe(403);
      expect(mocks.getUser).not.toHaveBeenCalled();
      expect(mocks.reserveAIRequest).not.toHaveBeenCalled();

      expectNoGeneration();
    });

    it("uses the authenticated user identity", async () => {
      await POST(request(body));

      expect(mocks.reserveAIRequest)
        .toHaveBeenCalledWith(userId);
    });

    it.each(["USER_LIMIT", "GLOBAL_LIMIT"])(
      "rejects exhausted quota: %s",
      async (reason) => {
        mocks.reserveAIRequest.mockResolvedValue({
          allowed: false,
          reason,
          remaining: 0,
        });

        const response = await POST(request(body));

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

      const response = await POST(request(body));

      expect(response.status).toBe(503);

      expectNoGeneration();
    });

    it("reserves quota before generation", async () => {
      await POST(request(body));

      expect(mocks.reserveAIRequest).toHaveBeenCalledTimes(1);

      expect(
        mocks.reserveAIRequest.mock.invocationCallOrder[0]
      ).toBeLessThan(
        generation.mock.invocationCallOrder[0]
      );
    });

    it("dispatches only the requested operation", async () => {
      await POST(request(body));

      expect(generation).toHaveBeenCalledTimes(1);
      expect(otherGeneration).not.toHaveBeenCalled();
    });

    it("returns structured output and remaining quota", async () => {
      const response = await POST(request(body));

      expect(response.status).toBe(200);

      expect(await response.json()).toMatchObject({
        success: true,
        ...expected,
        ...metadata,
        remaining: 19,
      });
    });

    it("prevents caching of successful responses", async () => {
      const response = await POST(request(body));

      expect(response.headers.get("cache-control"))
        .toBe("private, no-store");

      expect(response.headers.get("x-content-type-options"))
        .toBe("nosniff");
    });

    it("prevents caching of error responses", async () => {
      const response = await POST(
        request(body, {
          Origin: "https://untrusted.example",
        })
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
        generation.mockResolvedValue({
          success: false,
          code,
          message: "AI generation failed.",
        });

        const response = await POST(request(body));

        expect(response.status).toBe(status);

        expect(await response.json()).toMatchObject({
          success: false,
          code,
          remaining: 19,
        });
      }
    );

    it("does not expose unexpected internal errors", async () => {
      generation.mockRejectedValue(
        new Error("Private credential: test-secret")
      );

      const response = await POST(request(body));

      expect(response.status).toBe(500);

      const content = await response.text();

      expect(content).not.toContain("test-secret");
      expect(content).toContain("UNKNOWN_ERROR");
    });
  }
);

describe("Interview API input forwarding", () => {
  it("passes validated setup and cancellation signal", async () => {
    const incoming = request({
      action: "start",
      setup: {
        ...setup,
        jobTitle: `  ${setup.jobTitle}  `,
      },
    });

    await POST(incoming);

    expect(mocks.generateInterviewQuestions)
      .toHaveBeenCalledWith(setup, incoming.signal);
  });

  it("passes validated answer and cancellation signal", async () => {
    const incoming = request({
      action: "evaluate",
      input: {
        ...answerInput,
        answer: `  ${answerInput.answer}  `,
      },
    });

    await POST(incoming);

    expect(mocks.evaluateInterviewAnswer)
      .toHaveBeenCalledWith(answerInput, incoming.signal);
  });
});

describe("Disabled AI deployment", () => {

  it("blocks disabled generation request 1", async () => {
    vi.stubEnv("AI_ENABLED", "false");

    try {
      const response = await POST(request(startBody));

      expect(response.status).toBe(503);

      const body = await response.json();

      expect(body.success).toBe(false);
      expect(body.code).toBe("SERVICE_UNAVAILABLE");
      expect(body.message).toContain("disabled");

      expect(response.headers.get("cache-control"))
        .toContain("no-store");

      expect(mocks.reserveAIRequest)
        .not.toHaveBeenCalled();

      expect(mocks.generateInterviewQuestions).not.toHaveBeenCalled();
      expect(mocks.evaluateInterviewAnswer).not.toHaveBeenCalled();
    } finally {
      vi.unstubAllEnvs();
    }
  });

  it("blocks disabled generation request 2", async () => {
    vi.stubEnv("AI_ENABLED", "false");

    try {
      const response = await POST(request(evaluateBody));

      expect(response.status).toBe(503);

      const body = await response.json();

      expect(body.success).toBe(false);
      expect(body.code).toBe("SERVICE_UNAVAILABLE");
      expect(body.message).toContain("disabled");

      expect(response.headers.get("cache-control"))
        .toContain("no-store");

      expect(mocks.reserveAIRequest)
        .not.toHaveBeenCalled();

      expect(mocks.generateInterviewQuestions).not.toHaveBeenCalled();
      expect(mocks.evaluateInterviewAnswer).not.toHaveBeenCalled();
    } finally {
      vi.unstubAllEnvs();
    }
  });

});
