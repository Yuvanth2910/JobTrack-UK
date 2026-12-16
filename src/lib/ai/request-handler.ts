import "server-only";

import { isAIEnabled } from "@/lib/ai/enabled";

import { NextResponse } from "next/server";
import { z } from "zod";

import { createClient } from "@/lib/supabase/server";
import type { AIGenerationInput } from "@/lib/ai/types";
import { reserveAIRequest } from "@/lib/ai/usage";
import { AI_LIMITS } from "@/lib/ai/config";
import {
  getApplicationContext,
  type ApplicationContext,
} from "@/lib/ai/application-context";
import { aiHistorySchema, buildAIHistory } from "@/lib/ai/history";

const requestSchema = z.object({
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

  history: aiHistorySchema.optional(),

  consent: z.literal(true),
}).strict();

const streamingRequestSchema = requestSchema.extend({
  includeApplicationContext: z.boolean().optional(),
  saveConversation: z.boolean().optional(),
  conversationId: z.string().uuid().nullable().optional(),
}).refine(
  (value) => !value.conversationId || value.saveConversation === true,
  "Storage consent is required."
);

export interface AIStorageContext {
  userId: string;
  conversationId: string | null;
}

const MAX_BODY_BYTES = 150000;

export function respond(
  data: Record<string, unknown>,
  status = 200
) {
  return NextResponse.json(data, {
    status,
    headers: {
      "Cache-Control": "private, no-store",
    },
  });
}

export async function handleAIRequest(
  request: Request,
  generate: (
    input: AIGenerationInput,
    remaining: number,
    signal: AbortSignal,
    storage?: AIStorageContext
  ) => Promise<Response> | Response,
  options: {
    allowStorage?: boolean;
    allowApplicationContext?: boolean;
  } = {}
): Promise<Response> {
  try {
    // Reject cross-origin browser requests.

    const origin = request.headers.get("origin");

    if (
      origin &&
      origin !== new URL(request.url).origin
    ) {
      return respond({
        success: false,
        code: "FORBIDDEN",
        message: "Request origin is not allowed.",
      }, 403);
    }

    // Verify the authenticated user.

    const supabase = await createClient();

    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return respond({
        success: false,
        code: "UNAUTHENTICATED",
        message: "Please sign in to use JobTrack AI.",
      }, 401);
    }

    // Require JSON requests.

    const contentType = request.headers
      .get("content-type")
      ?.split(";")[0]
      .trim()
      .toLowerCase();

    if (contentType !== "application/json") {
      return respond({
        success: false,
        code: "INVALID_CONTENT_TYPE",
        message: "A JSON request is required.",
      }, 415);
    }

    // Enforce a request body size limit.

    const reader = request.body?.getReader();

    if (!reader) {
      return respond({
        success: false,
        code: "INVALID_INPUT",
        message: "Request body is required.",
      }, 400);
    }

    const decoder = new TextDecoder();
    let bodyText = "";
    let bodyBytes = 0;

    try {
      while (true) {
        const { done, value } = await reader.read();

        if (done) break;

        bodyBytes += value.byteLength;

        if (bodyBytes > MAX_BODY_BYTES) {
          await reader.cancel();

          return respond({
            success: false,
            code: "PAYLOAD_TOO_LARGE",
            message: "The AI request is too large.",
          }, 413);
        }

        bodyText += decoder.decode(value, {
          stream: true,
        });
      }

      bodyText += decoder.decode();
    } finally {
      reader.releaseLock();
    }

    // Parse and validate the request.

    let body: unknown;

    try {
      body = JSON.parse(bodyText);
    } catch {
      return respond({
        success: false,
        code: "INVALID_JSON",
        message: "Invalid JSON request.",
      }, 400);
    }

    const validated = streamingRequestSchema.safeParse(body);

    if (!validated.success) {
      return respond({
        success: false,
        code: "INVALID_INPUT",
        message:
          "Provide a valid prompt, conversation history, feature and consent.",
      }, 400);
    }

    const saveConversation =
      validated.data.saveConversation === true;

    const conversationId =
      validated.data.conversationId ?? null;

    if (
      !options.allowStorage &&
      (
        validated.data.saveConversation !== undefined ||
        validated.data.conversationId !== undefined
      )
    ) {
      return respond({
        success: false,
        code: "INVALID_INPUT",
        message: "Storage is not supported by this endpoint.",
      }, 400);
    }

    const includeApplicationContext =
      validated.data.includeApplicationContext === true;

    if (
      !options.allowApplicationContext &&
      validated.data.includeApplicationContext !== undefined
    ) {
      return respond({
        success: false,
        code: "INVALID_INPUT",
        message: "Application context is not supported by this endpoint.",
      }, 400);
    }

    if (
      includeApplicationContext &&
      validated.data.feature !== "career-assistant"
    ) {
      return respond({
        success: false,
        code: "INVALID_INPUT",
        message: "Application context is only available for the career assistant.",
      }, 400);
    }

    let history = validated.data.history;

    if (saveConversation) {
      if (validated.data.feature !== "career-assistant") {
        return respond({
          success: false,
          code: "INVALID_INPUT",
          message: "Storage is only available for the career assistant.",
        }, 400);
      }

      // Never trust client-supplied history for saved chats.
      history = [];

      if (conversationId) {
        const { data: conversation, error } = await supabase
          .from("ai_conversations")
          .select("id")
          .eq("id", conversationId)
          .eq("user_id", user.id)
          .maybeSingle();

        if (error) {
          return respond({
            success: false,
            code: "STORAGE_ERROR",
            message: "Unable to load the conversation.",
          }, 500);
        }

        if (!conversation) {
          return respond({
            success: false,
            code: "CONVERSATION_NOT_FOUND",
            message: "Conversation not found.",
          }, 404);
        }

        const { data: messages, error: messagesError } =
          await supabase
            .from("ai_messages")
            .select("role, content")
            .eq("conversation_id", conversationId)
            .eq("user_id", user.id)
            .order("created_at", { ascending: true })
            .order("id", { ascending: true })
            .limit(100);

        if (messagesError) {
          return respond({
            success: false,
            code: "STORAGE_ERROR",
            message: "Unable to load conversation history.",
          }, 500);
        }

        const parsed = z.array(z.object({
          role: z.enum(["user", "assistant"]),
          content: z.string(),
        })).safeParse(messages ?? []);

        if (!parsed.success) {
          return respond({
            success: false,
            code: "STORAGE_ERROR",
            message: "Invalid saved conversation history.",
          }, 500);
        }

        if (parsed.data.length >= 100) {
          return respond({
            success: false,
            code: "MESSAGE_LIMIT",
            message: "Start a new conversation to continue.",
          }, 409);
        }

        history = buildAIHistory(parsed.data);
      }
    }

    let applicationContext: ApplicationContext | undefined;

    if (includeApplicationContext) {
      const result = await getApplicationContext(
        supabase,
        user.id
      );

      if (!result.success) {
        return respond({
          success: false,
          code: "APPLICATION_CONTEXT_ERROR",
          message: "Unable to load your applications. Please try again or disable application context.",
        }, 503);
      }

      applicationContext = result.context;
    }

    // Reserve usage using the verified user identity.

    if (request.signal.aborted) {
      return respond({
        success: false,
        code: "INVALID_INPUT",
        message: "The request was cancelled.",
      }, 400);
    }

    if (!isAIEnabled()) {
      return respond({
        success: false,
        code: "SERVICE_UNAVAILABLE",
        message:
          "AI generation is currently disabled in this deployment. You can continue using the other JobTrack UK features.",
      }, 503);
    }

    const reservation = await reserveAIRequest(user.id);

    if (!reservation.allowed) {
      const quotaReached =
        reservation.reason === "USER_LIMIT" ||
        reservation.reason === "GLOBAL_LIMIT";

      return respond({
        success: false,
        code: reservation.reason,
        message: quotaReached
          ? "Daily AI usage limit reached. Try again tomorrow."
          : "The AI service is temporarily unavailable.",
        remaining: 0,
      }, quotaReached ? 429 : 503);
    }

    return await generate(
      {
        prompt: validated.data.prompt,
        feature: validated.data.feature,
        ...(history !== undefined
          ? { history }
          : {}),
        ...(applicationContext !== undefined
          ? { applicationContext }
          : {}),
      },
      reservation.remaining,
      request.signal,
      ...(saveConversation
        ? [{ userId: user.id, conversationId }] as const
        : [] as const)
    );

  } catch {
    return respond({
      success: false,
      code: "INTERNAL_ERROR",
      message: "Unable to process the AI request.",
    }, 500);
  }
}
