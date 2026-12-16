import "server-only";

import { z } from "zod";
import { createAdminClient } from "@/lib/supabase/admin";

export const AI_STORAGE_LIMITS = {
  maxConversations: 50,
  maxMessages: 100,
  maxTitleLength: 150,
  maxPromptLength: 12000,
  maxResponseLength: 24000,
} as const;

const exchangeSchema = z.object({
  userId: z.string().uuid(),

  conversationId: z.string().uuid().nullable(),

  prompt: z.string()
    .trim()
    .min(1)
    .max(AI_STORAGE_LIMITS.maxPromptLength),

  response: z.string()
    .trim()
    .min(1)
    .max(AI_STORAGE_LIMITS.maxResponseLength),

  model: z.string()
    .trim()
    .min(1)
    .max(100),
}).strict();

export type SaveAIExchangeInput =
  z.infer<typeof exchangeSchema>;

export type AIStorageErrorCode =
  | "INVALID_INPUT"
  | "CONVERSATION_NOT_FOUND"
  | "CONVERSATION_LIMIT"
  | "MESSAGE_LIMIT"
  | "STORAGE_ERROR";

export type SaveAIExchangeResult =
  | {
      success: true;
      conversationId: string;
    }
  | {
      success: false;
      code: AIStorageErrorCode;
      message: string;
    };

function storageFailure(
  code: AIStorageErrorCode
): SaveAIExchangeResult {
  const messages: Record<AIStorageErrorCode, string> = {
    INVALID_INPUT:
      "Invalid conversation data.",

    CONVERSATION_NOT_FOUND:
      "Conversation not found.",

    CONVERSATION_LIMIT:
      "You have reached the 50-conversation limit. Delete an older conversation to continue.",

    MESSAGE_LIMIT:
      "This conversation has reached its message limit. Start a new conversation to continue.",

    STORAGE_ERROR:
      "Unable to save the conversation. Please try again.",
  };

  return {
    success: false,
    code,
    message: messages[code],
  };
}

/**
 * Saves a completed user-assistant exchange atomically.
 *
 * The user ID must come from verified server-side
 * authentication, never directly from the request body.
 */
export async function saveAIExchange(
  input: SaveAIExchangeInput
): Promise<SaveAIExchangeResult> {
  const validated = exchangeSchema.safeParse(input);

  if (!validated.success) {
    return storageFailure("INVALID_INPUT");
  }

  try {
    const admin = createAdminClient();

    const { data, error } = await admin.rpc(
      "save_ai_exchange",
      {
        p_user_id: validated.data.userId,
        p_conversation_id:
          validated.data.conversationId,
        p_prompt: validated.data.prompt,
        p_response: validated.data.response,
        p_model: validated.data.model,
      }
    );

    if (error) {
      if (error.code === "P0001") {
        switch (error.message) {
          case "CONVERSATION_NOT_FOUND":
            return storageFailure(
              "CONVERSATION_NOT_FOUND"
            );

          case "CONVERSATION_LIMIT":
            return storageFailure(
              "CONVERSATION_LIMIT"
            );

          case "MESSAGE_LIMIT":
            return storageFailure(
              "MESSAGE_LIMIT"
            );
        }
      }

      return storageFailure("STORAGE_ERROR");
    }

    const conversationId = z.string()
      .uuid()
      .safeParse(data);

    if (!conversationId.success) {
      return storageFailure("STORAGE_ERROR");
    }

    return {
      success: true,
      conversationId: conversationId.data,
    };
  } catch {
    return storageFailure("STORAGE_ERROR");
  }
}
