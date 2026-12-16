import "server-only";

import { generateText } from "ai";
import { z } from "zod";

import { AI_LIMITS, getAIConfig } from "./config";
import { getAIModel } from "./provider";
import { getSystemPrompt } from "./prompts";
import { handleAIError } from "./errors";
import { aiHistorySchema } from "./history";

import type {
  AIGenerationInput,
  AIGenerationResult,
} from "./types";

const generationSchema = z.object({
  history: aiHistorySchema.optional(),

  prompt: z
    .string()
    .trim()
    .min(1)
    .max(AI_LIMITS.maxPromptLength),

  feature: z.enum([
    "career-assistant",
    "job-tracker",
    "job-description",
    "cv-analysis",
    "interview-coach",
    "writing-assistant",
    "learning-roadmap",
    "career-insights",
  ]),
});

export async function generateAIResponse(
  input: AIGenerationInput
): Promise<AIGenerationResult> {
  const validated = generationSchema.safeParse(input);

  if (!validated.success) {
    return {
      success: false,
      code: "INVALID_INPUT",
      message: "Please provide a valid AI request.",
    };
  }

  const startedAt = Date.now();

  try {
    const config = getAIConfig();

    const result = await generateText({
      model: getAIModel(),
      system: getSystemPrompt(validated.data.feature),
      ...(validated.data.history?.length
        ? {
            messages: [
              ...validated.data.history,
              {
                role: "user" as const,
                content: validated.data.prompt,
              },
            ],
          }
        : {
            prompt: validated.data.prompt,
          }),
      maxOutputTokens: AI_LIMITS.maxOutputTokens,
      maxRetries: AI_LIMITS.maxRetries,
      abortSignal: AbortSignal.timeout(AI_LIMITS.timeoutMs),
    });

    const text = result.text.trim();

    if (!text) {
      return {
        success: false,
        code: "EMPTY_RESPONSE",
        message: "The AI returned an empty response.",
      };
    }

    return {
      success: true,
      text,
      model: config.model,
      usage: {
        inputTokens: result.usage.inputTokens ?? null,
        outputTokens: result.usage.outputTokens ?? null,
        totalTokens: result.usage.totalTokens ?? null,
      },
      durationMs: Date.now() - startedAt,
    };
  } catch (error) {
    return handleAIError(error);
  }
}
