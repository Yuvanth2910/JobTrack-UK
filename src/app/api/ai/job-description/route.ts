import { isAIEnabled } from "@/lib/ai/enabled";
import { NextResponse } from "next/server";

import { createClient } from "@/lib/supabase/server";
import { reserveAIRequest } from "@/lib/ai/usage";

import {
  jobDescriptionInputSchema,
} from "@/lib/ai/job-description/schema";

import {
  analyseJobDescription,
} from "@/lib/ai/job-description/generate";

const MAX_BODY_BYTES = 100000;

function respond(
  body: Record<string, unknown>,
  status = 200
) {
  return NextResponse.json(body, {
    status,
    headers: {
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}

export async function POST(request: Request) {
  try {
    const origin = request.headers.get("origin");

    if (
      origin &&
      origin !== new URL(request.url).origin
    ) {
      return respond({
        success: false,
        code: "FORBIDDEN",
        message: "Cross-origin requests are not allowed.",
      }, 403);
    }

    const supabase = await createClient();

    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return respond({
        success: false,
        code: "UNAUTHORISED",
        message: "Please sign in to continue.",
      }, 401);
    }

    const contentType =
      request.headers.get("content-type") || "";

    if (
      contentType.split(";")[0].trim().toLowerCase()
        !== "application/json"
    ) {
      return respond({
        success: false,
        code: "INVALID_INPUT",
        message: "Expected a JSON request.",
      }, 415);
    }

    if (!request.body) {
      return respond({
        success: false,
        code: "INVALID_INPUT",
        message: "Request body is required.",
      }, 400);
    }

    const reader = request.body.getReader();
    const decoder = new TextDecoder();

    let receivedBytes = 0;
    let body = "";

    try {
      while (true) {
        const { done, value } = await reader.read();

        if (done) break;

        receivedBytes += value.byteLength;

        if (receivedBytes > MAX_BODY_BYTES) {
          await reader.cancel().catch(() => {});

          return respond({
            success: false,
            code: "INVALID_INPUT",
            message: "Request body is too large.",
          }, 413);
        }

        body += decoder.decode(value, {
          stream: true,
        });
      }

      body += decoder.decode();
    } finally {
      reader.releaseLock();
    }

    let parsed: unknown;

    try {
      parsed = JSON.parse(body);
    } catch {
      return respond({
        success: false,
        code: "INVALID_INPUT",
        message: "Invalid JSON request.",
      }, 400);
    }

    const validated =
      jobDescriptionInputSchema.safeParse(parsed);

    if (!validated.success) {
      return respond({
        success: false,
        code: "INVALID_INPUT",
        message:
          "Enter a valid job description and enable AI processing consent.",
      }, 400);
    }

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

    const reservation =
      await reserveAIRequest(user.id);

    if (!reservation.allowed) {
      const limitReached =
        reservation.reason === "USER_LIMIT" ||
        reservation.reason === "GLOBAL_LIMIT";

      return respond({
        success: false,
        code: limitReached
          ? "RATE_LIMIT"
          : "SERVICE_UNAVAILABLE",
        message: limitReached
          ? "Daily AI usage limit reached. Please try again later."
          : "AI usage verification is temporarily unavailable.",
        remaining: 0,
      }, limitReached ? 429 : 503);
    }

    const result = await analyseJobDescription(
      validated.data,
      request.signal
    );

    if (!result.success) {
      const status =
        result.code === "INVALID_INPUT" ? 400 :
        result.code === "RATE_LIMIT" ? 429 :
        result.code === "TIMEOUT" ? 504 :
        result.code === "PROVIDER_UNAVAILABLE" ? 503 :
        result.code === "CONFIGURATION_ERROR" ? 503 :
        502;

      return respond({
        ...result,
        remaining: reservation.remaining,
      }, status);
    }

    return respond({
      ...result,
      remaining: reservation.remaining,
    });

  } catch {
    return respond({
      success: false,
      code: "UNKNOWN_ERROR",
      message:
        "Unable to analyse the job description. Please try again.",
    }, 500);
  }
}
