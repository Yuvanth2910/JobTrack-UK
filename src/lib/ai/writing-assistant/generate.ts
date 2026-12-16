import "server-only";

import { generateText, Output } from "ai";

import {
  AI_LIMITS,
  getAIConfig,
} from "@/lib/ai/config";

import { getAIModel } from "@/lib/ai/provider";
import { handleAIError } from "@/lib/ai/errors";

import type {
  AIGenerationFailure,
  AITokenUsage,
} from "@/lib/ai/types";

import {
  WRITING_LIMITS,
  writingInputSchema,
  writingResultSchema,
  type WritingInput,
  type WritingResult,
  type WritingType,
} from "./schema";

import {
  writingProviderSchema,
} from "./provider-schema";

import {
  buildWritingSystemPrompt,
  buildWritingPrompt,
} from "./prompt";

export type WritingGenerationResult =
  | {
      success: true;
      writing: WritingResult;
      model: string;
      usage: AITokenUsage;
      durationMs: number;
    }
  | AIGenerationFailure;

const EMAIL_WRITING_TYPES: readonly WritingType[] = [
  "Recruiter Email",
  "Follow-up Email",
  "Interview Thank You",
];

function createGenerationSignal(
  requestSignal?: AbortSignal
): AbortSignal {
  const timeoutSignal = AbortSignal.timeout(
    AI_LIMITS.timeoutMs
  );

  return requestSignal
    ? AbortSignal.any([
        requestSignal,
        timeoutSignal,
      ])
    : timeoutSignal;
}

export async function generateWriting(
  input: WritingInput,
  requestSignal?: AbortSignal
): Promise<WritingGenerationResult> {
  const validated = writingInputSchema.safeParse(input);

  if (!validated.success) {
    return {
      success: false,
      code: "INVALID_INPUT",
      message:
        "Please provide valid writing details and consent.",
    };
  }

  const startedAt = Date.now();

  try {
    const config = getAIConfig();

    const signal = createGenerationSignal(
      requestSignal
    );

    signal.throwIfAborted();

    const result = await generateText({
      model: getAIModel(),

      system: buildWritingSystemPrompt(
        validated.data.writingType
      ),

      prompt: buildWritingPrompt(
        validated.data
      ),

      output: Output.object({
        schema: writingProviderSchema,
      }),

      maxOutputTokens:
        WRITING_LIMITS.maxOutputTokens,

      maxRetries: 0,

      abortSignal: signal,
    });

    signal.throwIfAborted();

    const output = writingResultSchema.safeParse(
      result.output
    );

    if (!output.success) {
      return {
        success: false,
        code: "UNKNOWN_ERROR",
        message:
          "The AI returned an invalid writing draft. Please try again.",
      };
    }

    const requiresSubject =
      EMAIL_WRITING_TYPES.includes(
        validated.data.writingType
      );

    if (
      requiresSubject &&
      output.data.subject === null
    ) {
      return {
        success: false,
        code: "UNKNOWN_ERROR",
        message:
          "The AI returned an email without a subject. Please try again.",
      };
    }

    const writing: WritingResult = {
      ...output.data,

      subject: requiresSubject
        ? output.data.subject
        : null,
    };

    return {
      success: true,

      writing,

      model: config.model,

      usage: {
        inputTokens:
          result.usage?.inputTokens ?? null,

        outputTokens:
          result.usage?.outputTokens ?? null,

        totalTokens:
          result.usage?.totalTokens ?? null,
      },

      durationMs: Date.now() - startedAt,
    };
  } catch (error) {
    return handleAIError(error);
  }
}
