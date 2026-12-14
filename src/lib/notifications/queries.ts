import "server-only";

import { requireAuth } from "@/lib/auth";

import {
  getLondonDate,
} from "@/lib/analytics/statistics";

import {
  generateNotifications,
  FOLLOW_UP_DAYS,
} from "@/lib/notifications/statistics";

import type {
  NotificationApplication,
  NotificationData,
} from "@/lib/types/notification";

const NOTIFICATION_BATCH_SIZE = 500;

const NOTIFICATION_ERROR =
  "Unable to load notifications. Please try again.";

/**
 * Retrieve eligible applications belonging to
 * the currently authenticated user.
 */
export async function getNotifications(): Promise<NotificationData> {
  const { supabase, userId } = await requireAuth();

  const now = new Date();

  const today = getLondonDate(now);

  const followUpDate = new Date(
    `${today}T00:00:00.000Z`,
  );

  followUpDate.setUTCDate(
    followUpDate.getUTCDate() - FOLLOW_UP_DAYS,
  );

  const followUpCutoff = followUpDate
    .toISOString()
    .slice(0, 10);

  const applications: NotificationApplication[] = [];

  let offset = 0;

  while (true) {
    const { data, count, error } = await supabase
      .from("applications")
      .select(
        "id, company_name, job_title, application_date, status, updated_at",
        { count: "exact" },
      )
      .eq("user_id", userId)
      .lte("application_date", today)
      .or(
        `status.in.(Interview,Offer),and(status.in.(Applied,"Under Review"),application_date.lte.${followUpCutoff})`,
      )
      .order("updated_at", {
        ascending: false,
      })
      .order("id", {
        ascending: true,
      })
      .range(
        offset,
        offset + NOTIFICATION_BATCH_SIZE - 1,
      );

    if (
      error ||
      data === null ||
      count === null
    ) {
      console.error(
        "Notification retrieval failed:",
        {
          code: error?.code,
        },
      );

      throw new Error(NOTIFICATION_ERROR);
    }

    if (data.length === 0) {
      if (offset < count) {
        console.error(
          "Notification pagination returned an incomplete result.",
        );

        throw new Error(NOTIFICATION_ERROR);
      }

      break;
    }

    applications.push(
      ...(data as NotificationApplication[]),
    );

    offset += data.length;

    if (offset >= count) {
      break;
    }
  }

  return generateNotifications(
    applications,
    now,
  );
}
