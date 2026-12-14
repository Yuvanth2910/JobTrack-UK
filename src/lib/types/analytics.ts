import type { Application } from "@/lib/types/application";

import type {
  ApplicationStatusCounts,
} from "@/lib/types/dashboard";

import type {
  EmploymentType,
} from "@/lib/validations/application";

export const ANALYTICS_RANGES = [
  "7d",
  "30d",
  "90d",
  "all",
] as const;

export type AnalyticsRange =
  (typeof ANALYTICS_RANGES)[number];

export type AnalyticsApplication = Pick<
  Application,
  | "company_name"
  | "employment_type"
  | "application_date"
  | "status"
>;

export interface AnalyticsStatistics {
  totalApplications: number;
  respondedApplications: number;
  awaitingResponse: number;
  interviews: number;
  offers: number;
  rejected: number;
  withdrawn: number;
  responseRate: number;
  interviewRate: number;
  offerRate: number;
  rejectionRate: number;
}

export interface MonthlyActivity {
  month: string;
  label: string;
  count: number;
}

export type EmploymentCategory =
  EmploymentType | "Not specified";

export interface EmploymentBreakdown {
  type: EmploymentCategory;
  count: number;
  percentage: number;
}

export interface CompanyBreakdown {
  company: string;
  count: number;
  percentage: number;
}

export interface AnalyticsDateRange {
  startDate: string | null;
  endDate: string;
}

export interface AnalyticsData {
  range: AnalyticsRange;
  dateRange: AnalyticsDateRange;
  statistics: AnalyticsStatistics;
  statusCounts: ApplicationStatusCounts;
  monthlyActivity: MonthlyActivity[];
  employmentBreakdown: EmploymentBreakdown[];
  topCompanies: CompanyBreakdown[];
}
