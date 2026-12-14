import "server-only";

import { requireAuth } from "@/lib/auth";

import {
  calculateAnalyticsData,
  getAnalyticsDateRange,
} from "@/lib/analytics/statistics";

import type {
  AnalyticsApplication,
  AnalyticsData,
  AnalyticsRange,
} from "@/lib/types/analytics";

const ANALYTICS_BATCH_SIZE = 500;

const ANALYTICS_ERROR =
  "Unable to load analytics data. Please try again.";

/**
 * Retrieve analytics data belonging to the
 * currently authenticated user.
 *
 * Only the fields required for analytics are selected.
 * Records are retrieved in batches to avoid silently
 * truncating large application datasets.
 */
export async function getAnalyticsData(
  range: AnalyticsRange = "all",
): Promise<AnalyticsData> {
  const { supabase, userId } = await requireAuth();

  // Use the same reference time throughout retrieval
  // and calculation to keep date boundaries consistent.
  const now = new Date();

  const dateRange = getAnalyticsDateRange(
    range,
    now,
  );

  const applications: AnalyticsApplication[] = [];

  let offset = 0;

  while (true) {
    let query = supabase
      .from("applications")
      .select(
        "company_name, employment_type, application_date, status",
        {
          count: "exact",
        },
      )
      .eq("user_id", userId)
      .lte(
        "application_date",
        dateRange.endDate,
      );

    if (dateRange.startDate !== null) {
      query = query.gte(
        "application_date",
        dateRange.startDate,
      );
    }

    const { data, count, error } = await query
      .order("application_date", {
        ascending: true,
      })
      .order("id", {
        ascending: true,
      })
      .range(
        offset,
        offset + ANALYTICS_BATCH_SIZE - 1,
      );

    if (
      error ||
      data === null ||
      count === null
    ) {
      console.error(
        "Analytics application retrieval failed:",
        {
          code: error?.code,
        },
      );

      throw new Error(ANALYTICS_ERROR);
    }

    if (data.length === 0) {
      if (offset < count) {
        console.error(
          "Analytics pagination returned an incomplete result.",
        );

        throw new Error(ANALYTICS_ERROR);
      }

      break;
    }

    applications.push(
      ...(data as AnalyticsApplication[]),
    );

    offset += data.length;

    if (offset >= count) {
      break;
    }
  }

  return calculateAnalyticsData(
    applications,
    range,
    now,
  );
}
