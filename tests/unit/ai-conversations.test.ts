import {
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vitest";

const mocks = vi.hoisted(() => ({
  createAdminClient: vi.fn(),
  rpc: vi.fn(),
}));

vi.mock("server-only", () => ({}));

vi.mock("@/lib/supabase/admin", () => ({
  createAdminClient: mocks.createAdminClient,
}));

import {
  saveAIExchange,
  AI_STORAGE_LIMITS,
  type SaveAIExchangeInput,
} from "@/lib/ai/conversations";

const userId =
  "11111111-1111-4111-8111-111111111111";

const conversationId =
  "22222222-2222-4222-8222-222222222222";

const validInput: SaveAIExchangeInput = {
  userId,
  conversationId: null,
  prompt: "Explain React hooks.",
  response: "React hooks enable reusable stateful logic.",
  model: "gemini-test-model",
};

describe("AI conversation storage", () => {
  beforeEach(() => {
    vi.resetAllMocks();

    mocks.createAdminClient.mockReturnValue({
      rpc: mocks.rpc,
    });

    mocks.rpc.mockResolvedValue({
      data: conversationId,
      error: null,
    });
  });

  it("defines the expected storage limits", () => {
    expect(AI_STORAGE_LIMITS).toEqual({
      maxConversations: 50,
      maxMessages: 100,
      maxTitleLength: 150,
      maxPromptLength: 12000,
      maxResponseLength: 24000,
    });
  });

  it("saves a new conversation", async () => {
    expect(
      await saveAIExchange(validInput)
    ).toEqual({
      success: true,
      conversationId,
    });

    expect(mocks.rpc).toHaveBeenCalledWith(
      "save_ai_exchange",
      {
        p_user_id: userId,
        p_conversation_id: null,
        p_prompt: validInput.prompt,
        p_response: validInput.response,
        p_model: validInput.model,
      }
    );
  });

  it("appends to an existing conversation", async () => {
    const result = await saveAIExchange({
      ...validInput,
      conversationId,
    });

    expect(result.success).toBe(true);

    expect(mocks.rpc).toHaveBeenCalledWith(
      "save_ai_exchange",
      expect.objectContaining({
        p_conversation_id: conversationId,
      })
    );
  });

  it("trims message content before saving", async () => {
    await saveAIExchange({
      ...validInput,
      prompt: "  Hello  ",
      response: "  World  ",
    });

    expect(mocks.rpc).toHaveBeenCalledWith(
      "save_ai_exchange",
      expect.objectContaining({
        p_prompt: "Hello",
        p_response: "World",
      })
    );
  });

  it.each([
    ["invalid user ID", { userId: "invalid" }],
    ["invalid conversation ID", {
      conversationId: "invalid",
    }],
    ["empty prompt", { prompt: "" }],
    ["blank prompt", { prompt: "   " }],
    ["oversized prompt", {
      prompt: "a".repeat(12001),
    }],
    ["empty response", { response: "" }],
    ["blank response", { response: "   " }],
    ["oversized response", {
      response: "a".repeat(24001),
    }],
    ["empty model", { model: "" }],
    ["oversized model", {
      model: "a".repeat(101),
    }],
  ])("rejects %s", async (_, patch) => {
    const result = await saveAIExchange({
      ...validInput,
      ...patch,
    });

    expect(result).toMatchObject({
      success: false,
      code: "INVALID_INPUT",
    });

    expect(mocks.rpc).not.toHaveBeenCalled();

    expect(
      mocks.createAdminClient
    ).not.toHaveBeenCalled();
  });

  it.each([
    "CONVERSATION_NOT_FOUND",
    "CONVERSATION_LIMIT",
    "MESSAGE_LIMIT",
  ])("handles database error %s", async (code) => {
    mocks.rpc.mockResolvedValue({
      data: null,
      error: {
        code: "P0001",
        message: code,
      },
    });

    expect(
      await saveAIExchange(validInput)
    ).toMatchObject({
      success: false,
      code,
    });
  });

  it("hides unexpected database error details", async () => {
    mocks.rpc.mockResolvedValue({
      data: null,
      error: {
        code: "XX000",
        message: "private-database-details",
      },
    });

    const result = await saveAIExchange(validInput);

    expect(result).toMatchObject({
      success: false,
      code: "STORAGE_ERROR",
    });

    expect(JSON.stringify(result)).not.toContain(
      "private-database-details"
    );
  });

  it("rejects an invalid database response", async () => {
    mocks.rpc.mockResolvedValue({
      data: "invalid-uuid",
      error: null,
    });

    expect(
      await saveAIExchange(validInput)
    ).toMatchObject({
      success: false,
      code: "STORAGE_ERROR",
    });
  });

  it("handles a missing database response", async () => {
    mocks.rpc.mockResolvedValue({
      data: null,
      error: null,
    });

    expect(
      await saveAIExchange(validInput)
    ).toMatchObject({
      success: false,
      code: "STORAGE_ERROR",
    });
  });

  it("handles admin configuration errors", async () => {
    mocks.createAdminClient.mockImplementation(() => {
      throw new Error("private-configuration-error");
    });

    const result = await saveAIExchange(validInput);

    expect(result).toMatchObject({
      success: false,
      code: "STORAGE_ERROR",
    });

    expect(JSON.stringify(result)).not.toContain(
      "private-configuration-error"
    );
  });

  it("handles rejected database requests", async () => {
    mocks.rpc.mockRejectedValue(
      new Error("Network unavailable")
    );

    expect(
      await saveAIExchange(validInput)
    ).toMatchObject({
      success: false,
      code: "STORAGE_ERROR",
    });
  });
});
