import {
  BriefcaseBusiness,
  CalendarCheck,
  Clock3,
  TrendingUp,
  Plus,
  AlertCircle,
} from "lucide-react";

import Link from "next/link";
import { Suspense } from "react";
import { connection } from "next/server";

import { DashboardLayout } from "@/components/layout/dashboard-layout";
import { StatCard } from "@/components/dashboard/stat-card";
import { RecentApplications } from "@/components/dashboard/recent-applications";
import { ApplicationOverview } from "@/components/dashboard/application-overview";
import { DashboardSkeleton } from "@/components/dashboard/dashboard-skeleton";

import { requireAuth } from "@/lib/auth";
import { getDashboardData } from "@/lib/dashboard/queries";

import type { DashboardData } from "@/lib/types/dashboard";

function getFirstName(fullName: unknown): string {
  if (typeof fullName !== "string") {
    return "";
  }

  return fullName.trim().split(/\s+/)[0] ?? "";
}

function getCurrentDate(): string {
  return new Intl.DateTimeFormat("en-GB", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "Europe/London",
  }).format(new Date());
}

export default function Home() {
  return (
    <Suspense fallback={<DashboardSkeleton />}>
      <AuthenticatedDashboard />
    </Suspense>
  );
}

async function AuthenticatedDashboard() {
  await connection();

  const { claims } = await requireAuth();

  const firstName = getFirstName(claims.user_metadata?.full_name);

  const currentDate = getCurrentDate();

  let dashboardData: DashboardData;

  try {
    dashboardData = await getDashboardData();
  } catch (error) {
    if (
      !(error instanceof Error) ||
      error.message !== "Unable to load dashboard data. Please try again."
    ) {
      throw error;
    }

    return (
      <DashboardLayout>
        <div className="mx-auto max-w-7xl">
          <div
            role="alert"
            className="flex flex-col items-start gap-3 rounded-2xl border border-red-200 bg-red-50 p-5 text-red-700 dark:border-red-500/20 dark:bg-red-500/10 dark:text-red-400 sm:flex-row"
          >
            <AlertCircle size={22} className="shrink-0" />

            <div>
              <h2 className="font-semibold">Unable to load dashboard</h2>

              <p className="mt-1 text-sm">
                We couldn&apos;t retrieve your application statistics. Please refresh
                the page and try again.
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

  const { statistics, statusCounts, recentApplications } = dashboardData;

  return (
    <DashboardLayout>
      <div className="mx-auto max-w-7xl space-y-8">
        {/* Personalised dashboard heading */}
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="text-sm font-medium text-primary">{currentDate}</p>

            <h1 className="mt-2 text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
              {firstName ? `Welcome back, ${firstName}!` : "Welcome back!"}
            </h1>

            <p className="mt-2 text-sm text-muted">
              Here&apos;s an overview of your job search progress.
            </p>
          </div>

          <Link
            href="/applications/new"
            className="flex h-11 items-center gap-2 rounded-xl bg-primary px-5 text-sm font-semibold text-primary-foreground transition-colors hover:bg-primary-hover"
          >
            <Plus size={18} />
            Add application
          </Link>
        </div>

        {/* Dynamic statistics */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <StatCard
            title="Total applications"
            value={String(statistics.totalApplications)}
            description="Applications recorded"
            icon={BriefcaseBusiness}
          />

          <StatCard
            title="Interviews"
            value={String(statistics.interviews)}
            description="Applications at interview stage"
            icon={CalendarCheck}
          />

          <StatCard
            title="Awaiting response"
            value={String(statistics.awaitingResponse)}
            description="Applied or under review"
            icon={Clock3}
          />

          <StatCard
            title="Response rate"
            value={`${statistics.responseRate}%`}
            description="Estimated from current statuses"
            icon={TrendingUp}
          />
        </div>

        {/* Dynamic application overview */}
        <ApplicationOverview statusCounts={statusCounts} />

        {/* Dynamic recent applications */}
        <RecentApplications applications={recentApplications} />
      </div>
    </DashboardLayout>
  );
}
