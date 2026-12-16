import "server-only";

import { generateText, Output } from "ai";

import { AI_LIMITS, getAIConfig } from "../config";
import { getAIModel } from "../provider";
import { handleAIError } from "../errors";

import type {
  AIGenerationFailure,
  AITokenUsage,
} from "../types";

import {
  JOB_DESCRIPTION_LIMITS,
  jobDescriptionInputSchema,
  jobDescriptionAnalysisSchema,
  type JobDescriptionInput,
  type JobDescriptionAnalysis,
} from "./schema";

import {
  JOB_DESCRIPTION_SYSTEM_PROMPT,
  buildJobDescriptionPrompt,
} from "./prompt";

export interface JobDescriptionSuccess {
  success: true;
  analysis: JobDescriptionAnalysis;
  model: string;
  usage: AITokenUsage;
  durationMs: number;
}

export type JobDescriptionResult =
  | JobDescriptionSuccess
  | AIGenerationFailure;

export async function analyseJobDescription(
  input: JobDescriptionInput,
  requestSignal?: AbortSignal
): Promise<JobDescriptionResult> {
  const validated =
    jobDescriptionInputSchema.safeParse(input);

  if (!validated.success) {
    return {
      success: false,
      code: "INVALID_INPUT",
      message: "Please provide a valid job description and consent.",
    };
  }

  const startedAt = Date.now();

  try {
    const config = getAIConfig();

    const timeout = AbortSignal.timeout(
      AI_LIMITS.timeoutMs
    );

    const signal = requestSignal
      ? AbortSignal.any([requestSignal, timeout])
      : timeout;

    const result = await generateText({
      model: getAIModel(),

      system: JOB_DESCRIPTION_SYSTEM_PROMPT,

      prompt: buildJobDescriptionPrompt(
        validated.data
      ),

      output: Output.object({
        schema: jobDescriptionAnalysisSchema,
      }),

      maxOutputTokens:
        JOB_DESCRIPTION_LIMITS.maxOutputTokens,

      maxRetries: AI_LIMITS.maxRetries,

      abortSignal: signal,
    });

    const analysis =
      jobDescriptionAnalysisSchema.safeParse(
        result.output
      );

    if (!analysis.success) {
      return {
        success: false,
        code: "UNKNOWN_ERROR",
        message:
          "The AI returned an invalid analysis. Please try again.",
      };
    }

    return {
      success: true,
      analysis: analysis.data,
      model: config.model,

      usage: {
        inputTokens:
          result.usage.inputTokens ?? null,

        outputTokens:
          result.usage.outputTokens ?? null,

        totalTokens:
          result.usage.totalTokens ?? null,
      },

      durationMs: Date.now() - startedAt,
    };
  } catch (error) {
    return handleAIError(error);
  }
}
