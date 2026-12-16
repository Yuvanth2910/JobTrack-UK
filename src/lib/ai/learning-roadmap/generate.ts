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
  ROADMAP_LIMITS,
  roadmapInputSchema,
  roadmapResultSchema,
  type RoadmapInput,
  type RoadmapResult,
} from "./schema";

import { roadmapProviderSchema } from "./provider-schema";

import {
  ROADMAP_SYSTEM_PROMPT,
  buildRoadmapPrompt,
} from "./prompt";

export type RoadmapGenerationResult =
  | {
      success: true;
      roadmap: RoadmapResult;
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
    ? AbortSignal.any([requestSignal, timeoutSignal])
    : timeoutSignal;
}

function normaliseText(value: string): string {
  return value.trim().toLowerCase().replace(/\s+/g, " ");
}

export function validateRoadmapSchedule(
  roadmap: RoadmapResult,
  input: RoadmapInput
): boolean {
  if (roadmap.weeks.length !== input.duration) {
    return false;
  }

  const weekTitles = new Set<string>();

  for (const [index, week] of roadmap.weeks.entries()) {
    if (week.week !== index + 1) {
      return false;
    }

    const title = normaliseText(week.title);

    if (weekTitles.has(title)) {
      return false;
    }

    weekTitles.add(title);

    let totalHours = 0;
    const taskTitles = new Set<string>();

    for (const task of week.tasks) {
      if (
        !Number.isFinite(task.estimatedHours) ||
        task.estimatedHours < 0.5 ||
        !Number.isInteger(task.estimatedHours * 2)
      ) {
        return false;
      }

      const taskTitle = normaliseText(task.title);

      if (taskTitles.has(taskTitle)) {
        return false;
      }

      taskTitles.add(taskTitle);

      totalHours += task.estimatedHours;
    }

    if (totalHours > input.weeklyHours) {
      return false;
    }
  }

  return true;
}

export async function generateRoadmap(
  input: RoadmapInput,
  requestSignal?: AbortSignal
): Promise<RoadmapGenerationResult> {
  const startedAt = Date.now();

  const validated = roadmapInputSchema.safeParse(input);

  if (!validated.success) {
    return {
      success: false,
      code: "INVALID_INPUT",
      message:
        "Please provide valid learning preferences and consent.",
    };
  }

  try {
    const config = getAIConfig();

    const signal = createGenerationSignal(requestSignal);

    signal.throwIfAborted();

    const result = await generateText({
      model: getAIModel(),

      system: ROADMAP_SYSTEM_PROMPT,

      prompt: buildRoadmapPrompt(validated.data),

      output: Output.object({
        schema: roadmapProviderSchema,
      }),

      maxOutputTokens: ROADMAP_LIMITS.maxOutputTokens,

      maxRetries: 0,

      abortSignal: signal,
    });

    signal.throwIfAborted();

    const roadmap = roadmapResultSchema.safeParse(
      result.output
    );

    if (!roadmap.success) {
      return {
        success: false,
        code: "UNKNOWN_ERROR",
        message:
          "The AI returned an invalid learning roadmap. Please try again.",
      };
    }

    if (
      !validateRoadmapSchedule(
        roadmap.data,
        validated.data
      )
    ) {
      return {
        success: false,
        code: "UNKNOWN_ERROR",
        message:
          "The generated roadmap did not match your study schedule. Please try again.",
      };
    }

    return {
      success: true,

      roadmap: roadmap.data,

      model: config.model,

      usage: {
        inputTokens: result.usage?.inputTokens ?? null,
        outputTokens: result.usage?.outputTokens ?? null,
        totalTokens: result.usage?.totalTokens ?? null,
      },

      durationMs: Date.now() - startedAt,
    };
  } catch (error) {
    return handleAIError(error);
  }
}
