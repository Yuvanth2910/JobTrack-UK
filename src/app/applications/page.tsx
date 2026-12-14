import { Suspense } from "react";
import Link from "next/link";
import { connection } from "next/server";

import { Plus, BriefcaseBusiness, SearchX, AlertCircle } from "lucide-react";

import { DashboardLayout } from "@/components/layout/dashboard-layout";

import { ApplicationTable } from "@/components/applications/application-table";

import { ApplicationFilters } from "@/components/applications/application-filters";

import { ApplicationPagination } from "@/components/applications/application-pagination";

import {
  getApplications,
  parseApplicationFilters,
} from "@/lib/applications/queries";

import type { PaginatedApplications } from "@/lib/types/application";

type ApplicationsPageProps = {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export default function ApplicationsPage({
  searchParams,
}: ApplicationsPageProps) {
  return (
    <Suspense fallback={<ApplicationsLoading />}>
      <ApplicationsContent searchParams={searchParams} />
    </Suspense>
  );
}

async function ApplicationsContent({ searchParams }: ApplicationsPageProps) {
  await connection();

  const params = await searchParams;

  const filters = parseApplicationFilters(params);

  let result: PaginatedApplications;

  try {
    result = await getApplications(filters);
  } catch (error) {
    if (
      !(error instanceof Error) ||
      error.message !== "Unable to load your applications. Please try again."
    ) {
      throw error;
    }

    return (
      <DashboardLayout>
        <div className="mx-auto max-w-7xl space-y-6">
          <ApplicationsHeader />

          <div
            role="alert"
            className="rounded-2xl border border-red-200 bg-red-50 p-6 dark:border-red-900 dark:bg-red-950/30"
          >
            <div className="flex items-start gap-3">
              <AlertCircle
                size={22}
                className="shrink-0 text-red-600 dark:text-red-400"
              />

              <div>
                <h2 className="font-semibold text-red-800 dark:text-red-300">
                  Unable to load applications
                </h2>

                <p className="mt-1 text-sm text-red-700 dark:text-red-400">
                  Something went wrong while retrieving your applications.
                  Please try again.
                </p>

                <Link
                  href="/applications"
                  className="mt-3 inline-block text-sm font-semibold text-red-700 underline dark:text-red-400"
                >
                  Return to applications
                </Link>
              </div>
            </div>
          </div>
        </div>
      </DashboardLayout>
    );
  }

  const { applications, totalCount, currentPage, totalPages, pageSize } =
    result;

  const hasFilters =
    filters.search !== "" || filters.status !== "all" || filters.type !== "all";

  const filtersKey = JSON.stringify(filters);

  return (
    <DashboardLayout>
      <div className="mx-auto max-w-7xl space-y-6">
        <ApplicationsHeader />

        <section className="overflow-hidden rounded-2xl border border-border bg-surface shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border px-5 py-5">
            <div>
              <h2 className="font-semibold text-foreground">
                {hasFilters ? "Matching applications" : "All applications"}
              </h2>

              <p className="mt-1 text-xs text-muted">
                Keep track of your job search.
              </p>
            </div>

            <span className="rounded-full bg-surface-secondary px-3 py-1.5 text-xs font-semibold text-muted">
              {totalCount} {totalCount === 1 ? "application" : "applications"}
            </span>
          </div>

          <ApplicationFilters key={filtersKey} filters={filters} />

          {applications.length > 0 ? (
            <ApplicationTable applications={applications} />
          ) : (
            <ApplicationsEmpty hasFilters={hasFilters} />
          )}

          <ApplicationPagination
            filters={filters}
            currentPage={currentPage}
            totalPages={totalPages}
            totalCount={totalCount}
            pageSize={pageSize}
          />
        </section>
      </div>
    </DashboardLayout>
  );
}

function ApplicationsHeader() {
  return (
    <div className="flex flex-wrap items-start justify-between gap-4">
      <div>
        <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-xl bg-blue-50 text-primary dark:bg-blue-500/10">
          <BriefcaseBusiness size={23} />
        </div>

        <h1 className="text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
          My applications
        </h1>

        <p className="mt-2 text-sm text-muted">
          Manage and track your job opportunities in one place.
        </p>
      </div>

      <Link
        href="/applications/new"
        className="inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-primary px-5 text-sm font-semibold text-primary-foreground transition-colors hover:bg-primary-hover"
      >
        <Plus size={18} />
        Add application
      </Link>
    </div>
  );
}

function ApplicationsEmpty({ hasFilters }: { hasFilters: boolean }) {
  const Icon = hasFilters ? SearchX : BriefcaseBusiness;

  return (
    <div className="flex flex-col items-center px-6 py-16 text-center">
      <div className="mb-5 flex h-16 w-16 items-center justify-center rounded-2xl bg-surface-secondary text-muted">
        <Icon size={30} />
      </div>

      <h3 className="text-lg font-semibold text-foreground">
        {hasFilters ? "No matching applications" : "No applications yet"}
      </h3>

      <p className="mt-2 max-w-sm text-sm leading-6 text-muted">
        {hasFilters
          ? "Try changing your search or filters to find the applications you are looking for."
          : "Start tracking your job search by adding your first application."}
      </p>

      <Link
        href={hasFilters ? "/applications" : "/applications/new"}
        className="mt-6 inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-primary px-5 text-sm font-semibold text-primary-foreground transition-colors hover:bg-primary-hover"
      >
        {!hasFilters && <Plus size={18} />}

        {hasFilters ? "Clear filters" : "Add your first application"}
      </Link>
    </div>
  );
}

function ApplicationsLoading() {
  return (
    <DashboardLayout loading>
      <div
        role="status"
        aria-label="Loading applications"
        className="mx-auto max-w-7xl animate-pulse space-y-6"
      >
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-3">
            <div className="h-12 w-12 rounded-xl bg-surface-secondary" />

            <div className="h-8 w-48 rounded-lg bg-surface-secondary" />

            <div className="h-4 w-56 max-w-full rounded bg-surface-secondary sm:w-72" />
          </div>

          <div className="h-11 w-36 shrink-0 rounded-xl bg-surface-secondary" />
        </div>

        <div className="overflow-hidden rounded-2xl border border-border bg-surface">
          <div className="border-b border-border p-5">
            <div className="h-5 w-40 rounded bg-surface-secondary" />

            <div className="mt-3 h-3 w-52 rounded bg-surface-secondary" />
          </div>

          <div className="space-y-4 border-b border-border p-5">
            <div className="h-4 w-32 rounded bg-surface-secondary" />

            <div className="h-11 w-full rounded-xl bg-surface-secondary" />

            <div className="grid gap-4 sm:grid-cols-3">
              {Array.from({ length: 3 }).map((_, index) => (
                <div
                  key={index}
                  className="h-11 rounded-xl bg-surface-secondary"
                />
              ))}
            </div>

            <div className="flex justify-end gap-3">
              <div className="h-10 w-28 rounded-xl bg-surface-secondary" />

              <div className="h-10 w-32 rounded-xl bg-surface-secondary" />
            </div>
          </div>

          {Array.from({ length: 5 }).map((_, index) => (
            <div
              key={index}
              className="flex items-center gap-4 border-b border-border p-5 last:border-0"
            >
              <div className="h-11 w-11 shrink-0 rounded-xl bg-surface-secondary" />

              <div className="flex-1 space-y-2">
                <div className="h-4 w-40 max-w-full rounded bg-surface-secondary" />

                <div className="h-3 w-52 max-w-full rounded bg-surface-secondary" />
              </div>

              <div className="hidden h-4 w-24 rounded bg-surface-secondary sm:block" />

              <div className="h-6 w-20 rounded-full bg-surface-secondary" />
            </div>
          ))}
        </div>

        <span className="sr-only">Loading your applications...</span>
      </div>
    </DashboardLayout>
  );
}
