import { Suspense } from "react";
import Link from "next/link";
import { connection } from "next/server";
import { notFound } from "next/navigation";

import { AlertCircle, ArrowLeft } from "lucide-react";

import { DashboardLayout } from "@/components/layout/dashboard-layout";
import { ApplicationForm } from "@/components/applications/application-form";

import { getApplicationById } from "@/lib/applications/queries";

import type { Application } from "@/lib/types/application";

type EditApplicationPageProps = {
  params: Promise<{
    id: string;
  }>;
};

export default function EditApplicationPage({
  params,
}: EditApplicationPageProps) {
  return (
    <Suspense fallback={<EditApplicationLoading />}>
      <EditApplicationContent params={params} />
    </Suspense>
  );
}

async function EditApplicationContent({ params }: EditApplicationPageProps) {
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
        <div className="mx-auto max-w-4xl space-y-6">
          <Link
            href="/applications"
            className="inline-flex items-center gap-2 text-sm font-medium text-muted hover:text-primary"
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
      <ApplicationForm
        key={application.id}
        mode="edit"
        application={application}
      />
    </DashboardLayout>
  );
}

function EditApplicationLoading() {
  return (
    <DashboardLayout loading>
      <div
        role="status"
        aria-label="Loading edit application form"
        className="mx-auto max-w-4xl animate-pulse space-y-6"
      >
        <div className="h-4 w-36 rounded bg-surface-secondary" />

        <div className="space-y-3">
          <div className="h-12 w-12 rounded-xl bg-surface-secondary" />

          <div className="h-8 w-48 rounded-lg bg-surface-secondary" />

          <div className="h-4 w-64 max-w-full rounded bg-surface-secondary" />
        </div>

        <div className="space-y-6 rounded-2xl border border-border bg-surface p-5 sm:p-8">
          <div className="h-5 w-36 rounded bg-surface-secondary" />

          <div className="grid gap-5 sm:grid-cols-2">
            {Array.from({ length: 8 }).map((_, index) => (
              <div key={index} className="space-y-2">
                <div className="h-4 w-28 rounded bg-surface-secondary" />

                <div className="h-12 w-full rounded-xl bg-surface-secondary" />
              </div>
            ))}
          </div>

          <div className="border-t border-border" />

          <div className="space-y-2">
            <div className="h-4 w-32 rounded bg-surface-secondary" />

            <div className="h-28 rounded-xl bg-surface-secondary" />
          </div>

          <div className="flex justify-end gap-3 border-t border-border pt-5">
            <div className="h-11 w-24 rounded-xl bg-surface-secondary" />

            <div className="h-11 w-36 rounded-xl bg-surface-secondary" />
          </div>
        </div>

        <span className="sr-only">Loading application information...</span>
      </div>
    </DashboardLayout>
  );
}
