import "server-only";

import { cvProviderSchema } from "./provider-schema";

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
  CV_ANALYSIS_LIMITS,
  cvAnalysisInputSchema,
  cvAnalysisSchema,
  type CVAnalysisInput,
  type CVAnalysis,
} from "./schema";

import {
  CV_ANALYSIS_SYSTEM_PROMPT,
  buildCVAnalysisPrompt,
} from "./prompt";

export interface CVAnalysisSuccess {
  success: true;
  analysis: CVAnalysis;
  model: string;
  usage: AITokenUsage;
  durationMs: number;
}

export type CVAnalysisResult =
  | CVAnalysisSuccess
  | AIGenerationFailure;

export async function analyseCV(
  input: CVAnalysisInput,
  requestSignal?: AbortSignal
): Promise<CVAnalysisResult> {
  const validated =
    cvAnalysisInputSchema.safeParse(input);

  if (!validated.success) {
    return {
      success: false,
      code: "INVALID_INPUT",
      message:
        "Please provide valid CV text and processing consent.",
    };
  }

  const startedAt = Date.now();

  try {
    const config = getAIConfig();

    const timeout = AbortSignal.timeout(
      AI_LIMITS.timeoutMs
    );

    const signal = requestSignal
      ? AbortSignal.any([
          requestSignal,
          timeout,
        ])
      : timeout;

    signal.throwIfAborted();

    const result = await generateText({
      model: getAIModel(),

      system: CV_ANALYSIS_SYSTEM_PROMPT,

      prompt: buildCVAnalysisPrompt(
        validated.data
      ),

      output: Output.object({
        schema: cvProviderSchema,
      }),

      maxOutputTokens:
        CV_ANALYSIS_LIMITS.maxOutputTokens,

      maxRetries: 0,

      abortSignal: signal,
    });

    signal.throwIfAborted();

    const parsed = cvAnalysisSchema.safeParse(
      result.output
    );

    if (!parsed.success) {
      return {
        success: false,
        code: "UNKNOWN_ERROR",
        message:
          "The AI returned an invalid CV analysis. Please try again.",
      };
    }

    const analysis = parsed.data;

    const hasJobDescription = Boolean(
      validated.data.jobDescription?.trim()
    );

    if (!hasJobDescription) {
      analysis.jobMatch = null;
    }

    if (
      hasJobDescription &&
      analysis.jobMatch === null
    ) {
      return {
        success: false,
        code: "UNKNOWN_ERROR",
        message:
          "The AI could not complete the job comparison. Please try again.",
      };
    }

    return {
      success: true,

      analysis,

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
