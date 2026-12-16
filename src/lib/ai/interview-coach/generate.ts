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
  INTERVIEW_LIMITS,
  interviewSetupSchema,
  interviewAnswerInputSchema,
  interviewQuestionsSchema,
  interviewFeedbackSchema,
  type InterviewSetup,
  type InterviewAnswerInput,
  type InterviewQuestions,
  type InterviewFeedback,
} from "./schema";

import {
  interviewQuestionsProviderSchema,
  interviewFeedbackProviderSchema,
} from "./provider-schema";

import {
  INTERVIEW_QUESTIONS_SYSTEM_PROMPT,
  INTERVIEW_FEEDBACK_SYSTEM_PROMPT,
  buildInterviewQuestionsPrompt,
  buildInterviewFeedbackPrompt,
} from "./prompt";

interface GenerationMetadata {
  model: string;
  usage: AITokenUsage;
  durationMs: number;
}

export type InterviewQuestionsResult =
  | ({
      success: true;
      questions: InterviewQuestions["questions"];
    } & GenerationMetadata)
  | AIGenerationFailure;

export type InterviewFeedbackResult =
  | ({
      success: true;
      feedback: InterviewFeedback;
    } & GenerationMetadata)
  | AIGenerationFailure;

function createGenerationSignal(
  requestSignal?: AbortSignal
): AbortSignal {
  const timeout = AbortSignal.timeout(
    AI_LIMITS.timeoutMs
  );

  return requestSignal
    ? AbortSignal.any([requestSignal, timeout])
    : timeout;
}

export async function generateInterviewQuestions(
  input: InterviewSetup,
  requestSignal?: AbortSignal
): Promise<InterviewQuestionsResult> {
  const validated = interviewSetupSchema.safeParse(input);

  if (!validated.success) {
    return {
      success: false,
      code: "INVALID_INPUT",
      message: "Please provide valid interview settings and consent.",
    };
  }

  const startedAt = Date.now();

  try {
    const config = getAIConfig();
    const signal = createGenerationSignal(requestSignal);

    signal.throwIfAborted();

    const result = await generateText({
      model: getAIModel(),

      system: INTERVIEW_QUESTIONS_SYSTEM_PROMPT,

      prompt: buildInterviewQuestionsPrompt(
        validated.data
      ),

      output: Output.object({
        schema: interviewQuestionsProviderSchema,
      }),

      maxOutputTokens: INTERVIEW_LIMITS.maxOutputTokens,

      maxRetries: 0,

      abortSignal: signal,
    });

    signal.throwIfAborted();

    const parsed = interviewQuestionsSchema.safeParse(
      result.output
    );

    if (!parsed.success) {
      return {
        success: false,
        code: "UNKNOWN_ERROR",
        message: "The AI returned invalid interview questions. Please try again.",
      };
    }

    const questions = parsed.data.questions;

    if (
      questions.length !== validated.data.questionCount
    ) {
      return {
        success: false,
        code: "UNKNOWN_ERROR",
        message: "The AI returned an incorrect number of questions. Please try again.",
      };
    }

    const uniqueQuestions = new Set(
      questions.map((item) =>
        item.question
          .trim()
          .toLowerCase()
          .replace(/\s+/g, " ")
      )
    );

    if (uniqueQuestions.size !== questions.length) {
      return {
        success: false,
        code: "UNKNOWN_ERROR",
        message: "The AI returned duplicate interview questions. Please try again.",
      };
    }

    const interviewType = validated.data.interviewType;

    const hasTechnical = questions.some(
      (item) => item.category === "Technical"
    );

    const hasBehavioural = questions.some(
      (item) => item.category === "Behavioural"
    );

    const validCategories =
      interviewType === "Mixed"
        ? hasTechnical && hasBehavioural
        : questions.every(
            (item) => item.category === interviewType
          );

    if (!validCategories) {
      return {
        success: false,
        code: "UNKNOWN_ERROR",
        message: "The AI returned questions that do not match the selected interview type.",
      };
    }

    return {
      success: true,

      questions,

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

export async function evaluateInterviewAnswer(
  input: InterviewAnswerInput,
  requestSignal?: AbortSignal
): Promise<InterviewFeedbackResult> {
  const validated =
    interviewAnswerInputSchema.safeParse(input);

  if (!validated.success) {
    return {
      success: false,
      code: "INVALID_INPUT",
      message: "Please provide a valid interview answer and consent.",
    };
  }

  const startedAt = Date.now();

  try {
    const config = getAIConfig();
    const signal = createGenerationSignal(requestSignal);

    signal.throwIfAborted();

    const result = await generateText({
      model: getAIModel(),

      system: INTERVIEW_FEEDBACK_SYSTEM_PROMPT,

      prompt: buildInterviewFeedbackPrompt(
        validated.data
      ),

      output: Output.object({
        schema: interviewFeedbackProviderSchema,
      }),

      maxOutputTokens: INTERVIEW_LIMITS.maxOutputTokens,

      maxRetries: 0,

      abortSignal: signal,
    });

    signal.throwIfAborted();

    const parsed = interviewFeedbackSchema.safeParse(
      result.output
    );

    if (!parsed.success) {
      return {
        success: false,
        code: "UNKNOWN_ERROR",
        message: "The AI returned invalid interview feedback. Please try again.",
      };
    }

    return {
      success: true,

      feedback: parsed.data,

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
