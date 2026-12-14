import { Suspense } from "react";
import type { Metadata } from "next";
import { connection } from "next/server";
import Link from "next/link";

import {
  AlertCircle,
  ChartNoAxesCombined,
  Plus,
} from "lucide-react";

import { DashboardLayout } from "@/components/layout/dashboard-layout";

import { AnalyticsFilters } from "@/components/analytics/analytics-filters";
import { AnalyticsOverview } from "@/components/analytics/analytics-overview";
import { ApplicationActivity } from "@/components/analytics/application-activity";
import { StatusDistribution } from "@/components/analytics/status-distribution";
import { EmploymentBreakdown } from "@/components/analytics/employment-breakdown";
import { TopCompanies } from "@/components/analytics/top-companies";
import { AnalyticsSkeleton } from "@/components/analytics/analytics-skeleton";

import { requireAuth } from "@/lib/auth";
import { getAnalyticsData } from "@/lib/analytics/queries";
import { parseAnalyticsRange } from "@/lib/analytics/statistics";

import type {
  AnalyticsData,
} from "@/lib/types/analytics";

export const metadata: Metadata = {
  title: "Analytics | JobTrack UK",
  description:
    "Understand your job application activity and recruitment progress.",
};

interface AnalyticsPageProps {
  searchParams: Promise<
    Record<string, string | string[] | undefined>
  >;
}

export default function AnalyticsPage({
  searchParams,
}: AnalyticsPageProps) {
  return (
    <Suspense fallback={<AnalyticsSkeleton />}>
      <AuthenticatedAnalytics
        searchParams={searchParams}
      />
    </Suspense>
  );
}

async function AuthenticatedAnalytics({
  searchParams,
}: AnalyticsPageProps) {
  await connection();

  await requireAuth();

  const params = await searchParams;

  const range = parseAnalyticsRange(
    params.range,
  );

  let analyticsData: AnalyticsData;

  try {
    analyticsData = await getAnalyticsData(range);
  } catch (error) {
    if (
      !(error instanceof Error) ||
      error.message !==
        "Unable to load analytics data. Please try again."
    ) {
      throw error;
    }

    return (
      <DashboardLayout>
        <div className="mx-auto max-w-7xl space-y-6">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
              Application Analytics
            </h1>

            <p className="mt-2 text-sm text-muted">
              Understand your job search performance and progress.
            </p>
          </div>

          <div
            role="alert"
            className="flex flex-col items-start gap-3 rounded-2xl border border-red-200 bg-red-50 p-5 text-red-700 dark:border-red-500/20 dark:bg-red-500/10 dark:text-red-400 sm:flex-row"
          >
            <AlertCircle
              size={22}
              className="shrink-0"
              aria-hidden="true"
            />

            <div>
              <h2 className="font-semibold">
                Unable to load analytics
              </h2>

              <p className="mt-1 text-sm">
                We couldn&apos;t retrieve your application
                statistics. Please refresh the page and try
                again.
              </p>

              <Link
                href="/applications"
                className="mt-4 inline-flex text-sm font-semibold underline underline-offset-4"
              >
                Go to applications
              </Link>
            </div>
          </div>
        </div>
      </DashboardLayout>
    );
  }

  const {
    dateRange,
    statistics,
    statusCounts,
    monthlyActivity,
    employmentBreakdown,
    topCompanies,
  } = analyticsData;

  const isEmpty =
    statistics.totalApplications === 0;

  return (
    <DashboardLayout>
      <div className="mx-auto max-w-7xl space-y-6">
        {/* Page heading */}
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
              Application Analytics
            </h1>

            <p className="mt-2 text-sm text-muted">
              Understand your job search performance and progress.
            </p>
          </div>

          <Link
            href="/applications"
            className="inline-flex h-11 items-center justify-center rounded-xl border border-border bg-surface px-4 text-sm font-semibold text-foreground transition-colors hover:bg-surface-secondary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
          >
            View applications
          </Link>
        </div>

        {/* Date range */}
        <AnalyticsFilters
          range={range}
          dateRange={dateRange}
        />

        {/* Empty state */}
        {isEmpty && (
          <section
            aria-label="Analytics empty state"
            className="rounded-2xl border border-border bg-surface p-6 text-center shadow-sm sm:p-8"
          >
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-surface-secondary text-primary">
              <ChartNoAxesCombined
                size={28}
                aria-hidden="true"
              />
            </div>

            <h2 className="mt-4 text-lg font-semibold text-foreground">
              No analytics data yet
            </h2>

            <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-muted">
              {range === "all"
                ? "Record your job applications to start tracking your activity and recruitment progress."
                : "No applications were recorded in this date range. Select a wider date range or add an application."}
            </p>

            <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
              {range !== "all" && (
                <Link
                  href="/analytics"
                  className="inline-flex h-10 items-center justify-center rounded-xl border border-border px-4 text-sm font-semibold text-foreground hover:bg-surface-secondary"
                >
                  View all time
                </Link>
              )}

              <Link
                href="/applications/new"
                className="inline-flex h-10 items-center justify-center gap-2 rounded-xl bg-primary px-4 text-sm font-semibold text-primary-foreground transition-colors hover:bg-primary-hover"
              >
                <Plus
                  size={17}
                  aria-hidden="true"
                />

                Add application
              </Link>
            </div>
          </section>
        )}

        {/* Summary statistics */}
        <AnalyticsOverview
          statistics={statistics}
        />

        {/* Application activity and status charts */}
        <div className="grid grid-cols-1 gap-6 2xl:grid-cols-2">
          <ApplicationActivity
            activity={monthlyActivity}
          />

          <StatusDistribution
            statusCounts={statusCounts}
          />
        </div>

        {/* Employment and company breakdowns */}
        <div className="grid grid-cols-1 gap-6 2xl:grid-cols-2">
          <EmploymentBreakdown
            breakdown={employmentBreakdown}
          />

          <TopCompanies
            companies={topCompanies}
          />
        </div>
      </div>
    </DashboardLayout>
  );
}
