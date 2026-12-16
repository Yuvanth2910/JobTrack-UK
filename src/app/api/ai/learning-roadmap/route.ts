import { isAIEnabled } from "@/lib/ai/enabled";
import { NextResponse } from "next/server";

import { createClient } from "@/lib/supabase/server";
import { reserveAIRequest } from "@/lib/ai/usage";

import {
  roadmapInputSchema,
} from "@/lib/ai/learning-roadmap/schema";

import {
  generateRoadmap,
} from "@/lib/ai/learning-roadmap/generate";

const MAX_BODY_BYTES = 150000;

function respond(
  body: Record<string, unknown>,
  status: number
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
      return respond(
        {
          success: false,
          code: "FORBIDDEN",
          message: "This request is not permitted.",
        },
        403
      );
    }

    const supabase = await createClient();

    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return respond(
        {
          success: false,
          code: "UNAUTHORISED",
          message: "Please sign in to continue.",
        },
        401
      );
    }

    const contentType = request.headers
      .get("content-type")
      ?.split(";")[0]
      .trim()
      .toLowerCase();

    if (contentType !== "application/json") {
      return respond(
        {
          success: false,
          code: "INVALID_INPUT",
          message: "The request must contain JSON.",
        },
        415
      );
    }

    if (!request.body) {
      return respond(
        {
          success: false,
          code: "INVALID_INPUT",
          message: "The request body is required.",
        },
        400
      );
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
          await reader.cancel();

          return respond(
            {
              success: false,
              code: "INVALID_INPUT",
              message: "The request is too large.",
            },
            413
          );
        }

        body += decoder.decode(value, {
          stream: true,
        });
      }

      body += decoder.decode();
    } finally {
      reader.releaseLock();
    }

    let parsedBody: unknown;

    try {
      parsedBody = JSON.parse(body);
    } catch {
      return respond(
        {
          success: false,
          code: "INVALID_INPUT",
          message: "The request contains invalid JSON.",
        },
        400
      );
    }

    const validated = roadmapInputSchema.safeParse(
      parsedBody
    );

    if (!validated.success) {
      return respond(
        {
          success: false,
          code: "INVALID_INPUT",
          message:
            "Please provide valid learning preferences and consent.",
        },
        400
      );
    }

    if (request.signal.aborted) {
      return respond(
        {
          success: false,
          code: "INVALID_INPUT",
          message: "The request was cancelled.",
        },
        400
      );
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

      return respond(
        {
          success: false,

          code: exhausted
            ? "RATE_LIMIT"
            : "SERVICE_UNAVAILABLE",

          message: exhausted
            ? "The daily AI request limit has been reached. Please try again after the quota resets."
            : "AI services are temporarily unavailable. Please try again later.",

          remaining: 0,
        },
        exhausted ? 429 : 503
      );
    }

    const result = await generateRoadmap(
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

      return respond(
        {
          ...result,
          remaining: quota.remaining,
        },
        status
      );
    }

    return respond(
      {
        ...result,
        remaining: quota.remaining,
      },
      200
    );
  } catch {
    return respond(
      {
        success: false,
        code: "UNKNOWN_ERROR",
        message:
          "Unable to generate your learning roadmap. Please try again.",
      },
      500
    );
  }
}
