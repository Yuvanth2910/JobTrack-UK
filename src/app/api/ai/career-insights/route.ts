import { isAIEnabled } from "@/lib/ai/enabled";
import { NextResponse } from "next/server";

import { createClient } from "@/lib/supabase/server";

import {
  reserveAIRequest,
} from "@/lib/ai/usage";

import {
  getApplicationContext,
} from "@/lib/ai/application-context";

import {
  careerInsightsInputSchema,
} from "@/lib/ai/career-insights/schema";

import {
  buildCareerInsightsOverview,
  buildCareerInsightsSnapshot,
} from "@/lib/ai/career-insights/context";

import {
  generateCareerInsights,
} from "@/lib/ai/career-insights/generate";

const MAX_BODY_BYTES = 20000;

function respond(
  body: unknown,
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

function unauthorised() {
  return respond(
    {
      success: false,
      code: "UNAUTHORISED",
      message: "Please sign in to continue.",
    },
    401
  );
}

function contextUnavailable() {
  return respond(
    {
      success: false,
      code: "SERVICE_UNAVAILABLE",
      message:
        "Unable to load your application statistics. Please try again.",
    },
    503
  );
}

export async function GET() {
  try {
    const supabase = await createClient();

    const {
      data: { user },
      error,
    } = await supabase.auth.getUser();

    if (error || !user) {
      return unauthorised();
    }

    const result = await getApplicationContext(
      supabase,
      user.id
    );

    if (!result.success) {
      return contextUnavailable();
    }

    return respond(
      {
        success: true,

        overview: buildCareerInsightsOverview(
          result.context
        ),
      },
      200
    );
  } catch {
    return respond(
      {
        success: false,
        code: "UNKNOWN_ERROR",
        message:
          "Unable to load your career overview. Please try again.",
      },
      500
    );
  }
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
          message: "Request origin is not allowed.",
        },
        403
      );
    }

    const supabase = await createClient();

    const {
      data: { user },
      error,
    } = await supabase.auth.getUser();

    if (error || !user) {
      return unauthorised();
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
          message: "Expected a JSON request.",
        },
        415
      );
    }

    if (!request.body) {
      return respond(
        {
          success: false,
          code: "INVALID_INPUT",
          message: "Request body is required.",
        },
        400
      );
    }

    const reader = request.body.getReader();

    const decoder = new TextDecoder();

    let receivedBytes = 0;
    let rawBody = "";

    try {
      while (true) {
        const { done, value } = await reader.read();

        if (done) {
          break;
        }

        receivedBytes += value.byteLength;

        if (receivedBytes > MAX_BODY_BYTES) {
          await reader.cancel();

          return respond(
            {
              success: false,
              code: "INVALID_INPUT",
              message: "Request body is too large.",
            },
            413
          );
        }

        rawBody += decoder.decode(value, {
          stream: true,
        });
      }

      rawBody += decoder.decode();
    } finally {
      reader.releaseLock();
    }

    let body: unknown;

    try {
      body = JSON.parse(rawBody);
    } catch {
      return respond(
        {
          success: false,
          code: "INVALID_INPUT",
          message: "Invalid JSON request.",
        },
        400
      );
    }

    const validated =
      careerInsightsInputSchema.safeParse(body);

    if (!validated.success) {
      return respond(
        {
          success: false,
          code: "INVALID_INPUT",
          message:
            "Please provide valid career preferences and consent.",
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

    const contextResult =
      await getApplicationContext(
        supabase,
        user.id
      );

    if (!contextResult.success) {
      return contextUnavailable();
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

    const quota = await reserveAIRequest(
      user.id
    );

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
            : "AI usage could not be verified. Please try again.",

          remaining: 0,
        },
        exhausted ? 429 : 503
      );
    }

    const snapshot =
      buildCareerInsightsSnapshot(
        contextResult.context
      );

    const overview =
      buildCareerInsightsOverview(
        contextResult.context
      );

    const result =
      await generateCareerInsights(
        validated.data,
        snapshot,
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
        overview,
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
          "Unable to generate your career insights. Please try again.",
      },
      500
    );
  }
}
