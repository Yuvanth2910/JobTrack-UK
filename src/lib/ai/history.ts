import { z } from "zod";

export const AI_HISTORY_LIMITS = {
  maxMessages: 10,
  maxCharacters: 12000,
} as const;

export const aiHistoryMessageSchema = z.object({
  role: z.enum(["user", "assistant"]),
  content: z
    .string()
    .trim()
    .min(1)
    .max(AI_HISTORY_LIMITS.maxCharacters),
}).strict();

export type AIHistoryMessage = z.infer<
  typeof aiHistoryMessageSchema
>;

export const aiHistorySchema = z
  .array(aiHistoryMessageSchema)
  .max(AI_HISTORY_LIMITS.maxMessages)
  .refine(
    (messages) =>
      messages.reduce(
        (total, message) =>
          total + message.content.length,
        0
      ) <= AI_HISTORY_LIMITS.maxCharacters,
    "Conversation history is too large."
  )
  .refine(
    (messages) =>
      messages.length % 2 === 0 &&
      messages.every(
        (message, index) =>
          message.role ===
          (index % 2 === 0 ? "user" : "assistant")
      ),
    "Invalid conversation message order."
  );

export function buildAIHistory(
  messages: readonly AIHistoryMessage[]
): AIHistoryMessage[] {
  const history: AIHistoryMessage[] = [];
  let totalCharacters = 0;

  for (
    let index = messages.length - 2;
    index >= 0;
    index -= 2
  ) {
    const user = messages[index];
    const assistant = messages[index + 1];

    if (
      user.role !== "user" ||
      assistant.role !== "assistant"
    ) {
      break;
    }

    const userContent = user.content.trim();
    const assistantContent = assistant.content.trim();

    const pairLength =
      userContent.length + assistantContent.length;

    if (
      !userContent ||
      !assistantContent ||
      history.length + 2 >
        AI_HISTORY_LIMITS.maxMessages ||
      totalCharacters + pairLength >
        AI_HISTORY_LIMITS.maxCharacters
    ) {
      break;
    }

    history.unshift(
      {
        role: "user",
        content: userContent,
      },
      {
        role: "assistant",
        content: assistantContent,
      }
    );

    totalCharacters += pairLength;
  }

  return history;
}
