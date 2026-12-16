import "server-only";

import { z } from "zod";
import { isAIEnabled } from "./enabled";

const aiConfigSchema = z.object({
  apiKey: z.string().trim().min(1),
  model: z.string().trim().min(1),
});

export function getAIConfig() {
  if (!isAIEnabled()) {
    throw new Error("AI_CONFIGURATION_ERROR");
  }

  const result = aiConfigSchema.safeParse({
    apiKey: process.env.GOOGLE_GENERATIVE_AI_API_KEY,
    model: process.env.AI_MODEL,
  });

  if (!result.success) {
    throw new Error("AI_CONFIGURATION_ERROR");
  }

  return result.data;
}

export const AI_LIMITS = {
  maxPromptLength: 12000,
  maxOutputTokens: 2048,
  timeoutMs: 30000,
  maxRetries: 0,
} as const;
