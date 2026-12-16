import "server-only";

import { z } from "zod";
import { createAdminClient } from "@/lib/supabase/admin";

export const AI_USAGE_LIMITS = {
  dailyPerUser: 20,
  dailyGlobal: 50,
  resetTimezone: "UTC",
} as const;

export type AIUsageResult =
  | {
      allowed: true;
      reason: "ALLOWED";
      remaining: number;
    }
  | {
      allowed: false;
      reason:
        | "USER_LIMIT"
        | "GLOBAL_LIMIT"
        | "INVALID_USER"
        | "SERVICE_ERROR";
      remaining: 0;
    };

const reservationSchema = z.discriminatedUnion(
  "allowed",
  [
    z.object({
      allowed: z.literal(true),
      reason: z.literal("ALLOWED"),
      remaining: z.number().int().min(0).max(19),
    }),

    z.object({
      allowed: z.literal(false),
      reason: z.enum([
        "USER_LIMIT",
        "GLOBAL_LIMIT",
      ]),
      remaining: z.literal(0),
    }),
  ]
);

export async function reserveAIRequest(
  userId: string
): Promise<AIUsageResult> {
  const validatedUser = z.uuid().safeParse(userId);

  if (!validatedUser.success) {
    return {
      allowed: false,
      reason: "INVALID_USER",
      remaining: 0,
    };
  }

  try {
    const supabase = createAdminClient();

    const { data, error } = await supabase.rpc(
      "reserve_ai_request",
      {
        p_user_id: validatedUser.data,
      }
    );

    if (
      error ||
      !Array.isArray(data) ||
      data.length !== 1
    ) {
      return {
        allowed: false,
        reason: "SERVICE_ERROR",
        remaining: 0,
      };
    }

    const result = reservationSchema.safeParse(
      data[0]
    );

    if (!result.success) {
      return {
        allowed: false,
        reason: "SERVICE_ERROR",
        remaining: 0,
      };
    }

    return result.data;
  } catch {
    return {
      allowed: false,
      reason: "SERVICE_ERROR",
      remaining: 0,
    };
  }
}
