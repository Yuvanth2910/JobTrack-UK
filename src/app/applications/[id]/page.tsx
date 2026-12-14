import { Suspense } from "react";
import Link from "next/link";
import { connection } from "next/server";
import { notFound } from "next/navigation";

import { AlertCircle, ArrowLeft } from "lucide-react";

import { DashboardLayout } from "@/components/layout/dashboard-layout";

import { ApplicationDetails } from "@/components/applications/application-details";

import { getApplicationById } from "@/lib/applications/queries";

import type { Application } from "@/lib/types/application";

type ApplicationDetailsPageProps = {
  params: Promise<{
    id: string;
  }>;
};

export default function ApplicationDetailsPage({
  params,
}: ApplicationDetailsPageProps) {
  return (
    <Suspense fallback={<ApplicationDetailsLoading />}>
      <ApplicationDetailsContent params={params} />
    </Suspense>
  );
}

async function ApplicationDetailsContent({
  params,
}: ApplicationDetailsPageProps) {
  await connection();

  const { id } = await params;

  let application: Application | null;

  try {
    application = await getApplicationById(id);
  } catch (error) {
    if (
      !(error instanceof Error) ||
      error.message !== "Unable to load this application. Please try again."
    ) {
      throw error;
    }

    return (
      <DashboardLayout>
        <div className="mx-auto max-w-5xl space-y-6">
          <Link
            href="/applications"
            className="inline-flex items-center gap-2 text-sm font-medium text-muted hover:text-foreground"
          >
            <ArrowLeft size={17} />
            Back to applications
          </Link>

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
                <h1 className="font-semibold text-red-800 dark:text-red-300">
                  Unable to load application
                </h1>

                <p className="mt-2 text-sm text-red-700 dark:text-red-400">
                  Something went wrong while retrieving this application. Please
                  try again.
                </p>
              </div>
            </div>
          </div>
        </div>
      </DashboardLayout>
    );
  }

  if (!application) {
    notFound();
  }

  return (
    <DashboardLayout>
      <ApplicationDetails application={application} />
    </DashboardLayout>
  );
}

function ApplicationDetailsLoading() {
  return (
    <DashboardLayout loading>
      <div
        role="status"
        aria-label="Loading application details"
        className="mx-auto max-w-5xl animate-pulse space-y-6"
      >
        <div className="h-4 w-36 rounded bg-surface-secondary" />

        <div className="rounded-2xl border border-border bg-surface p-6">
          <div className="flex items-center gap-4">
            <div className="h-16 w-16 shrink-0 rounded-2xl bg-surface-secondary" />

            <div className="min-w-0 flex-1 space-y-3">
              <div className="h-7 w-48 max-w-full rounded bg-surface-secondary" />

              <div className="h-4 w-64 max-w-full rounded bg-surface-secondary" />
            </div>
          </div>
        </div>

        <div className="rounded-2xl border border-border bg-surface p-6">
          <div className="mb-6 h-5 w-40 rounded bg-surface-secondary" />

          <div className="grid gap-6 sm:grid-cols-2">
            {Array.from({ length: 4 }).map((_, index) => (
              <div key={index} className="flex items-center gap-3">
                <div className="h-11 w-11 shrink-0 rounded-xl bg-surface-secondary" />

                <div className="flex-1 space-y-2">
                  <div className="h-3 w-20 rounded bg-surface-secondary" />

                  <div className="h-4 w-32 max-w-full rounded bg-surface-secondary" />
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="h-32 rounded-2xl border border-border bg-surface" />

        <div className="h-44 rounded-2xl border border-border bg-surface" />

        <span className="sr-only">Loading application details...</span>
      </div>
    </DashboardLayout>
  );
}
