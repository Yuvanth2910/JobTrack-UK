import { isAIEnabled } from "@/lib/ai/enabled";
import { NextResponse } from "next/server";

import { createClient } from "@/lib/supabase/server";

import { reserveAIRequest } from "@/lib/ai/usage";

import {
  cvAnalysisInputSchema,
} from "@/lib/ai/cv-analysis/schema";

import {
  analyseCV,
} from "@/lib/ai/cv-analysis/generate";

const MAX_BODY_BYTES = 200000;

function respond(
  body: object,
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

export async function POST(
  request: Request
) {
  try {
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

    const contentType = request.headers
      .get("content-type")
      ?.split(";")[0]
      .trim()
      .toLowerCase();

    if (contentType !== "application/json") {
      return respond({
        success: false,
        code: "INVALID_INPUT",
        message: "JSON request content is required.",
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

    let body = "";
    let receivedBytes = 0;

    try {
      while (true) {
        const { done, value } =
          await reader.read();

        if (done) {
          break;
        }

        receivedBytes += value.byteLength;

        if (receivedBytes > MAX_BODY_BYTES) {
          await reader.cancel().catch(
            () => undefined
          );

          return respond({
            success: false,
            code: "INVALID_INPUT",
            message: "Request is too large.",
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

    let payload: unknown;

    try {
      payload = JSON.parse(body);
    } catch {
      return respond({
        success: false,
        code: "INVALID_INPUT",
        message: "Invalid JSON request.",
      }, 400);
    }

    const validated =
      cvAnalysisInputSchema.safeParse(payload);

    if (!validated.success) {
      return respond({
        success: false,
        code: "INVALID_INPUT",
        message:
          "Provide valid CV text, an optional valid job description and processing consent.",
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

    const quota = await reserveAIRequest(
      user.id
    );

    if (!quota.allowed) {
      const limitReached =
        quota.reason === "USER_LIMIT" ||
        quota.reason === "GLOBAL_LIMIT";

      return respond({
        success: false,
        code: limitReached
          ? "RATE_LIMIT"
          : "SERVICE_UNAVAILABLE",
        message: limitReached
          ? "Daily AI usage limit reached. Please try again tomorrow."
          : "The AI service is temporarily unavailable.",
        remaining: 0,
      }, limitReached ? 429 : 503);
    }

    const result = await analyseCV(
      validated.data,
      request.signal
    );

    if (!result.success) {
      const status =
        result.code === "INVALID_INPUT"
          ? 400
          : result.code === "RATE_LIMIT"
            ? 429
            : result.code === "TIMEOUT"
              ? 504
              : result.code === "PROVIDER_UNAVAILABLE" ||
                  result.code === "CONFIGURATION_ERROR"
                ? 503
                : 502;

      return respond({
        ...result,
        remaining: quota.remaining,
      }, status);
    }

    return respond({
      ...result,
      remaining: quota.remaining,
    });
  } catch {
    return respond({
      success: false,
      code: "UNKNOWN_ERROR",
      message:
        "Unable to complete the CV analysis. Please try again.",
    }, 500);
  }
}
