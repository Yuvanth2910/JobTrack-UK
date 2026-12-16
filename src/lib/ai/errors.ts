import type { AIGenerationFailure } from "./types";

export function handleAIError(
  error: unknown
): AIGenerationFailure {
  const details =
    typeof error === "object" && error !== null
      ? (error as Record<string, unknown>)
      : {};

  if (
    error instanceof Error &&
    error.message === "AI_CONFIGURATION_ERROR"
  ) {
    return {
      success: false,
      code: "CONFIGURATION_ERROR",
      message: "The AI service is not configured correctly.",
    };
  }

  if (
    details.name === "AbortError" ||
    details.name === "TimeoutError"
  ) {
    return {
      success: false,
      code: "TIMEOUT",
      message: "The AI request timed out. Please try again.",
    };
  }

  if (details.statusCode === 429) {
    return {
      success: false,
      code: "RATE_LIMIT",
      message: "AI usage limit reached. Please try again later.",
    };
  }

  if (
    typeof details.statusCode === "number" &&
    details.statusCode >= 500
  ) {
    return {
      success: false,
      code: "PROVIDER_UNAVAILABLE",
      message: "The AI service is temporarily unavailable.",
    };
  }

  return {
    success: false,
    code: "UNKNOWN_ERROR",
    message: "Unable to generate an AI response. Please try again.",
  };
}
