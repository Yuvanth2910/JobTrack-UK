import type { AIHistoryMessage } from "./history";
import type { ApplicationContext } from "./application-context";

export type AIFeature =
  | "career-assistant"
  | "job-tracker"
  | "job-description"
  | "cv-analysis"
  | "interview-coach"
  | "writing-assistant"
  | "learning-roadmap"
  | "career-insights";

export type AIErrorCode =
  | "INVALID_INPUT"
  | "CONFIGURATION_ERROR"
  | "RATE_LIMIT"
  | "PROVIDER_UNAVAILABLE"
  | "TIMEOUT"
  | "EMPTY_RESPONSE"
  | "UNKNOWN_ERROR";

export interface AIGenerationInput {
  prompt: string;
  feature: AIFeature;
  history?: AIHistoryMessage[];
  applicationContext?: ApplicationContext;
}

export interface AITokenUsage {
  inputTokens: number | null;
  outputTokens: number | null;
  totalTokens: number | null;
}

export interface AIGenerationSuccess {
  success: true;
  text: string;
  model: string;
  usage: AITokenUsage;
  durationMs: number;
}

export interface AIGenerationFailure {
  success: false;
  code: AIErrorCode;
  message: string;
}

export type AIGenerationResult =
  | AIGenerationSuccess
  | AIGenerationFailure;
