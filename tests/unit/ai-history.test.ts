import { describe, expect, it } from "vitest";

import {
  AI_HISTORY_LIMITS,
  aiHistorySchema,
  buildAIHistory,
  type AIHistoryMessage,
} from "@/lib/ai/history";

function createPair(index: number): AIHistoryMessage[] {
  return [
    {
      role: "user",
      content: `Question ${index}`,
    },
    {
      role: "assistant",
      content: `Answer ${index}`,
    },
  ];
}

describe("AI conversation history validation", () => {
  it("accepts empty history", () => {
    expect(aiHistorySchema.safeParse([]).success).toBe(true);
  });

  it("accepts a valid conversation pair", () => {
    expect(
      aiHistorySchema.safeParse(createPair(1)).success
    ).toBe(true);
  });

  it("accepts ten messages", () => {
    const history = Array.from(
      { length: 5 },
      (_, index) => createPair(index)
    ).flat();

    expect(
      aiHistorySchema.safeParse(history).success
    ).toBe(true);
  });

  it("rejects more than ten messages", () => {
    const history = Array.from(
      { length: 6 },
      (_, index) => createPair(index)
    ).flat();

    expect(
      aiHistorySchema.safeParse(history).success
    ).toBe(false);
  });

  it("rejects system messages", () => {
    expect(
      aiHistorySchema.safeParse([
        { role: "system", content: "Invalid role" },
      ]).success
    ).toBe(false);
  });

  it("rejects tool messages", () => {
    expect(
      aiHistorySchema.safeParse([
        { role: "tool", content: "Invalid role" },
      ]).success
    ).toBe(false);
  });

  it("rejects incomplete conversation pairs", () => {
    expect(
      aiHistorySchema.safeParse([
        { role: "user", content: "Question" },
      ]).success
    ).toBe(false);
  });

  it("rejects incorrect message order", () => {
    expect(
      aiHistorySchema.safeParse(
        createPair(1).reverse()
      ).success
    ).toBe(false);
  });

  it("rejects blank messages", () => {
    expect(
      aiHistorySchema.safeParse([
        { role: "user", content: "   " },
        { role: "assistant", content: "Answer" },
      ]).success
    ).toBe(false);
  });

  it("rejects unexpected message properties", () => {
    expect(
      aiHistorySchema.safeParse([
        {
          role: "user",
          content: "Question",
          userId: "invalid",
        },
        {
          role: "assistant",
          content: "Answer",
        },
      ]).success
    ).toBe(false);
  });

  it("accepts the exact character limit", () => {
    expect(
      aiHistorySchema.safeParse([
        { role: "user", content: "a".repeat(6000) },
        { role: "assistant", content: "b".repeat(6000) },
      ]).success
    ).toBe(true);
  });

  it("rejects excessive combined history", () => {
    expect(
      aiHistorySchema.safeParse([
        { role: "user", content: "a".repeat(6000) },
        { role: "assistant", content: "b".repeat(6001) },
      ]).success
    ).toBe(false);
  });
});

describe("AI conversation history builder", () => {
  it("returns empty history for a new conversation", () => {
    expect(buildAIHistory([])).toEqual([]);
  });

  it("preserves valid conversation pairs", () => {
    const messages = createPair(1);

    expect(buildAIHistory(messages)).toEqual(messages);
  });

  it("keeps the five most recent conversation pairs", () => {
    const messages = Array.from(
      { length: 8 },
      (_, index) => createPair(index)
    ).flat();

    const history = buildAIHistory(messages);

    expect(history).toHaveLength(10);
    expect(history).toEqual(messages.slice(-10));
  });

  it("preserves chronological message order", () => {
    const messages = [
      ...createPair(1),
      ...createPair(2),
      ...createPair(3),
    ];

    expect(buildAIHistory(messages)).toEqual(messages);
  });

  it("trims message whitespace", () => {
    expect(
      buildAIHistory([
        { role: "user", content: "  Question  " },
        { role: "assistant", content: "  Answer  " },
      ])
    ).toEqual([
      { role: "user", content: "Question" },
      { role: "assistant", content: "Answer" },
    ]);
  });

  it("excludes incomplete conversation history", () => {
    expect(
      buildAIHistory([
        { role: "user", content: "Question" },
      ])
    ).toEqual([]);
  });

  it("excludes incorrectly ordered messages", () => {
    expect(
      buildAIHistory(createPair(1).reverse())
    ).toEqual([]);
  });

  it("excludes blank conversation pairs", () => {
    expect(
      buildAIHistory([
        { role: "user", content: " " },
        { role: "assistant", content: "Answer" },
      ])
    ).toEqual([]);
  });

  it("excludes a pair exceeding the character limit", () => {
    expect(
      buildAIHistory([
        { role: "user", content: "a".repeat(7000) },
        { role: "assistant", content: "b".repeat(7000) },
      ])
    ).toEqual([]);
  });

  it("retains recent pairs within the character budget", () => {
    const recent = createPair(2);

    const messages: AIHistoryMessage[] = [
      { role: "user", content: "a".repeat(7000) },
      { role: "assistant", content: "b".repeat(7000) },
      ...recent,
    ];

    expect(buildAIHistory(messages)).toEqual(recent);
  });

  it("does not mutate the original messages", () => {
    const messages = createPair(1);
    const original = structuredClone(messages);

    buildAIHistory(messages);

    expect(messages).toEqual(original);
  });

  it("always produces valid bounded history", () => {
    const messages = Array.from(
      { length: 20 },
      (_, index) => createPair(index)
    ).flat();

    const history = buildAIHistory(messages);

    expect(history.length).toBeLessThanOrEqual(
      AI_HISTORY_LIMITS.maxMessages
    );

    expect(
      aiHistorySchema.safeParse(history).success
    ).toBe(true);
  });
});
