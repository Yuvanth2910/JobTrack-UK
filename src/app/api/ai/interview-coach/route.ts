import { isAIEnabled } from "@/lib/ai/enabled";
import { NextResponse } from "next/server";

import { createClient } from "@/lib/supabase/server";
import { reserveAIRequest } from "@/lib/ai/usage";

import {
  interviewRequestSchema,
} from "@/lib/ai/interview-coach/schema";

import {
  generateInterviewQuestions,
  evaluateInterviewAnswer,
} from "@/lib/ai/interview-coach/generate";

const MAX_BODY_BYTES = 100000;

function respond(
  body: unknown,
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
        message: "Please sign in to use the Interview Coach.",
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
        message: "Content type must be application/json.",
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
    let totalBytes = 0;

    try {
      while (true) {
        const { done, value } = await reader.read();

        if (done) {
          break;
        }

        totalBytes += value.byteLength;

        if (totalBytes > MAX_BODY_BYTES) {
          await reader.cancel().catch(() => undefined);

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
      interviewRequestSchema.safeParse(parsed);

    if (!validated.success) {
      return respond({
        success: false,
        code: "INVALID_INPUT",
        message: "Please provide valid interview information and consent.",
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

    const quota = await reserveAIRequest(user.id);

    if (!quota.allowed) {
      const exhausted =
        quota.reason === "USER_LIMIT" ||
        quota.reason === "GLOBAL_LIMIT";

      return respond({
        success: false,

        code: exhausted
          ? "RATE_LIMIT"
          : "SERVICE_UNAVAILABLE",

        message: exhausted
          ? "The daily AI request limit has been reached. Please try again tomorrow."
          : "AI usage verification is temporarily unavailable.",

        remaining: 0,
      }, exhausted ? 429 : 503);
    }

    const data = validated.data;

    const result =
      data.action === "start"
        ? await generateInterviewQuestions(
            data.setup,
            request.signal
          )
        : await evaluateInterviewAnswer(
            data.input,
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
      action: data.action,
      remaining: quota.remaining,
    });
  } catch {
    return respond({
      success: false,
      code: "UNKNOWN_ERROR",
      message: "Unable to complete the interview request. Please try again.",
    }, 500);
  }
}
