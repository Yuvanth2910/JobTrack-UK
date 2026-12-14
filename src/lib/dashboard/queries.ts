import "server-only";

import { requireAuth } from "@/lib/auth";

import { APPLICATION_STATUSES } from "@/lib/validations/application";

import { calculateDashboardStatistics } from "@/lib/dashboard/statistics";

import type {
  ApplicationStatusCounts,
  DashboardData,
  RecentApplication,
} from "@/lib/types/dashboard";

const RECENT_APPLICATIONS_LIMIT = 5;

/**
 * Retrieve dashboard statistics and recent applications
 * belonging to the currently authenticated user.
 */
export async function getDashboardData(): Promise<DashboardData> {
  const { supabase, userId } = await requireAuth();

  // Retrieve exact counts for each application status.
  const statusQueries = APPLICATION_STATUSES.map(async (status) => {
    const { count, error } = await supabase
      .from("applications")
      .select("id", {
        count: "exact",
        head: true,
      })
      .eq("user_id", userId)
      .eq("status", status);

    if (error || count === null) {
      console.error("Dashboard status count failed:", {
        status,
        code: error?.code,
      });

      throw new Error(
        "Unable to load dashboard data. Please try again.",
      );
    }

    return {
      status,
      count,
    };
  });

  // Retrieve the five most recently recorded applications.
  const recentApplicationsQuery = supabase
    .from("applications")
    .select(
      "id, company_name, job_title, location, application_date, status, created_at",
    )
    .eq("user_id", userId)
    .order("created_at", { ascending: false })
    .order("id", { ascending: false })
    .limit(RECENT_APPLICATIONS_LIMIT);

  // Execute independent database queries concurrently.
  const [statusResults, recentResult] = await Promise.all([
    Promise.all(statusQueries),
    recentApplicationsQuery,
  ]);

  if (recentResult.error) {
    console.error("Dashboard recent applications failed:", {
      code: recentResult.error.code,
    });

    throw new Error(
      "Unable to load dashboard data. Please try again.",
    );
  }

  const statusCounts: ApplicationStatusCounts = {
    Applied: 0,
    "Under Review": 0,
    Interview: 0,
    Offer: 0,
    Rejected: 0,
    Withdrawn: 0,
  };

  for (const result of statusResults) {
    statusCounts[result.status] = result.count;
  }

  const statistics = calculateDashboardStatistics(statusCounts);

  return {
    statistics,
    statusCounts,
    recentApplications: (recentResult.data ?? []) as RecentApplication[],
  };
}
