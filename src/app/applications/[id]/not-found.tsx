import Link from "next/link";

import { ArrowLeft, SearchX } from "lucide-react";

import { DashboardLayout } from "@/components/layout/dashboard-layout";

export default function ApplicationNotFound() {
  return (
    <DashboardLayout>
      <div className="mx-auto max-w-5xl">
        <section className="flex flex-col items-center rounded-2xl border border-border bg-surface px-6 py-20 text-center shadow-sm">
          <div className="mb-6 flex h-20 w-20 items-center justify-center rounded-2xl bg-surface-secondary text-muted">
            <SearchX size={36} />
          </div>

          <h1 className="text-2xl font-bold tracking-tight text-foreground">
            Application not found
          </h1>

          <p className="mt-3 max-w-md text-sm leading-6 text-muted">
            This application could not be found or is no longer available.
          </p>

          <Link
            href="/applications"
            className="mt-7 inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-primary px-5 text-sm font-semibold text-primary-foreground transition-colors hover:bg-primary-hover"
          >
            <ArrowLeft size={17} />
            Back to applications
          </Link>
        </section>
      </div>
    </DashboardLayout>
  );
}
