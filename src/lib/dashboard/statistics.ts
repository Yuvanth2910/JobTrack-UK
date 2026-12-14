import type {
  ApplicationStatusCounts,
  DashboardStatistics,
} from "@/lib/types/dashboard";

/**
 * Calculate dashboard statistics from application status counts.
 *
 * This function is independent of authentication,
 * database connections and the user interface.
 */
export function calculateDashboardStatistics(
  statusCounts: ApplicationStatusCounts,
): DashboardStatistics {
  const totalApplications = Object.values(statusCounts).reduce(
    (total, count) => total + count,
    0,
  );

  const awaitingResponse =
    statusCounts.Applied + statusCounts["Under Review"];

  const respondedApplications =
    statusCounts.Interview +
    statusCounts.Offer +
    statusCounts.Rejected;

  const responseRate =
    totalApplications > 0
      ? Math.round(
          (respondedApplications / totalApplications) * 100,
        )
      : 0;

  return {
    totalApplications,
    interviews: statusCounts.Interview,
    awaitingResponse,
    offers: statusCounts.Offer,
    rejected: statusCounts.Rejected,
    withdrawn: statusCounts.Withdrawn,
    responseRate,
  };
}
