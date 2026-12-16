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
  INSIGHTS_LIMITS,
  careerInsightsInputSchema,
  careerInsightsResultSchema,
  type CareerInsightsInput,
  type CareerInsightsResult,
} from "./schema";

import type {
  CareerInsightsSnapshot,
} from "./context";

import {
  careerInsightsProviderSchema,
} from "./provider-schema";

import {
  CAREER_INSIGHTS_SYSTEM_PROMPT,
  buildCareerInsightsPrompt,
} from "./prompt";

export type CareerInsightsGenerationResult =
  | {
      success: true;
      insights: CareerInsightsResult;
      model: string;
      usage: AITokenUsage;
      durationMs: number;
    }
  | AIGenerationFailure;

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

export function validateInsightsActionPlan(
  insights: CareerInsightsResult
): boolean {
  const actions = insights.weeklyActionPlan;

  if (actions.length < 1 || actions.length > 7) {
    return false;
  }

  return actions.every(
    (action, index) => action.day === index + 1
  );
}

export async function generateCareerInsights(
  input: CareerInsightsInput,
  snapshot: CareerInsightsSnapshot,
  requestSignal?: AbortSignal
): Promise<CareerInsightsGenerationResult> {
  const startedAt = Date.now();

  const validated =
    careerInsightsInputSchema.safeParse(input);

  if (!validated.success) {
    return {
      success: false,
      code: "INVALID_INPUT",
      message:
        "Please provide valid career preferences and consent.",
    };
  }

  try {
    const config = getAIConfig();

    const signal =
      createGenerationSignal(requestSignal);

    signal.throwIfAborted();

    const result = await generateText({
      model: getAIModel(),

      system: CAREER_INSIGHTS_SYSTEM_PROMPT,

      prompt: buildCareerInsightsPrompt(
        validated.data,
        snapshot
      ),

      output: Output.object({
        schema: careerInsightsProviderSchema,
      }),

      maxOutputTokens:
        INSIGHTS_LIMITS.maxOutputTokens,

      maxRetries: AI_LIMITS.maxRetries,

      abortSignal: signal,
    });

    signal.throwIfAborted();

    const parsed =
      careerInsightsResultSchema.safeParse(
        result.output
      );

    if (!parsed.success) {
      return {
        success: false,
        code: "UNKNOWN_ERROR",
        message:
          "The AI returned an invalid career insights report. Please try again.",
      };
    }

    if (!validateInsightsActionPlan(parsed.data)) {
      return {
        success: false,
        code: "UNKNOWN_ERROR",
        message:
          "The AI returned an invalid weekly action plan. Please try again.",
      };
    }

    const insights: CareerInsightsResult = {
      ...parsed.data,

      strengths:
        snapshot.summary.totalApplications === 0
          ? []
          : parsed.data.strengths,

      areasForImprovement:
        snapshot.summary.totalApplications === 0
          ? []
          : parsed.data.areasForImprovement,
    };

    return {
      success: true,

      insights,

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
