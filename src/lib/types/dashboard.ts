import type { ApplicationStatus } from "@/lib/validations/application";

import type { Application } from "@/lib/types/application";

/**
 * Application counts grouped by their current status.
 */
export type ApplicationStatusCounts = Record<ApplicationStatus, number>;

/**
 * Summary statistics displayed on the dashboard.
 */
export interface DashboardStatistics {
  totalApplications: number;
  interviews: number;
  awaitingResponse: number;
  offers: number;
  rejected: number;
  withdrawn: number;
  responseRate: number;
}

/**
 * Application fields required by the recent applications table.
 */
export type RecentApplication = Pick<
  Application,
  | "id"
  | "company_name"
  | "job_title"
  | "location"
  | "application_date"
  | "status"
  | "created_at"
>;

/**
 * Complete dashboard data for the authenticated user.
 */
export interface DashboardData {
  statistics: DashboardStatistics;
  statusCounts: ApplicationStatusCounts;
  recentApplications: RecentApplication[];
}
