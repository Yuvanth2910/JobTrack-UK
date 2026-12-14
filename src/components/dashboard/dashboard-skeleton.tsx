import { DashboardLayout } from "@/components/layout/dashboard-layout";

export function DashboardSkeleton() {
  return (
    <DashboardLayout loading>
      <div
        role="status"
        aria-busy="true"
        aria-label="Loading dashboard"
        className="mx-auto max-w-7xl space-y-8 motion-safe:animate-pulse"
      >
        <span className="sr-only">Loading your dashboard...</span>

        {/* Dashboard heading */}
        <div
          aria-hidden="true"
          className="flex flex-wrap items-center justify-between gap-4"
        >
          <div className="space-y-3">
            <div className="h-3 w-40 rounded-md bg-surface-secondary" />

            <div className="h-8 w-56 rounded-lg bg-surface-secondary sm:w-72" />

            <div className="h-3 w-64 rounded-md bg-surface-secondary sm:w-80" />
          </div>

          <div className="h-11 w-40 rounded-xl bg-surface-secondary" />
        </div>

        {/* Statistics skeleton */}
        <div
          aria-hidden="true"
          className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4"
        >
          {Array.from({ length: 4 }).map((_, index) => (
            <div
              key={index}
              className="rounded-2xl border border-border bg-surface p-5 shadow-sm"
            >
              <div className="flex items-center justify-between">
                <div className="h-3 w-28 rounded-md bg-surface-secondary" />

                <div className="h-10 w-10 rounded-xl bg-surface-secondary" />
              </div>

              <div className="mt-5 h-8 w-16 rounded-lg bg-surface-secondary" />

              <div className="mt-3 h-3 w-36 rounded-md bg-surface-secondary" />
            </div>
          ))}
        </div>

        {/* Application overview skeleton */}
        <section
          aria-hidden="true"
          className="rounded-2xl border border-border bg-surface p-5 shadow-sm sm:p-6"
        >
          <div className="h-5 w-40 rounded-md bg-surface-secondary" />

          <div className="mt-2 h-3 w-56 rounded-md bg-surface-secondary" />

          <div className="mt-6 grid grid-cols-2 gap-x-6 gap-y-7 lg:grid-cols-3 xl:grid-cols-6">
            {Array.from({ length: 6 }).map((_, index) => (
              <div key={index} className="space-y-3">
                <div className="flex items-center gap-2">
                  <div className="h-2.5 w-2.5 rounded-full bg-surface-secondary" />

                  <div className="h-3 w-16 rounded-md bg-surface-secondary" />
                </div>

                <div className="h-7 w-10 rounded-md bg-surface-secondary" />

                <div className="h-2 w-full rounded-full bg-surface-secondary" />
              </div>
            ))}
          </div>

          <div className="mt-6 flex items-center justify-between border-t border-border pt-4">
            <div className="h-3 w-28 rounded-md bg-surface-secondary" />

            <div className="h-4 w-6 rounded-md bg-surface-secondary" />
          </div>
        </section>

        {/* Recent applications skeleton */}
        <section
          aria-hidden="true"
          className="overflow-hidden rounded-2xl border border-border bg-surface shadow-sm"
        >
          <div className="flex items-center justify-between border-b border-border p-5">
            <div className="space-y-2">
              <div className="h-5 w-40 rounded-md bg-surface-secondary" />

              <div className="h-3 w-48 rounded-md bg-surface-secondary" />
            </div>

            <div className="h-3 w-12 rounded-md bg-surface-secondary" />
          </div>

          {Array.from({ length: 3 }).map((_, index) => (
            <div
              key={index}
              className="flex items-center justify-between gap-4 border-b border-border p-5 last:border-0"
            >
              <div className="flex min-w-0 items-center gap-3">
                <div className="h-10 w-10 shrink-0 rounded-xl bg-surface-secondary" />

                <div className="space-y-2">
                  <div className="h-3 w-28 rounded-md bg-surface-secondary sm:w-40" />

                  <div className="h-3 w-20 rounded-md bg-surface-secondary sm:w-28" />
                </div>
              </div>

              <div className="hidden h-3 w-24 rounded-md bg-surface-secondary md:block" />

              <div className="hidden h-3 w-20 rounded-md bg-surface-secondary lg:block" />

              <div className="h-6 w-16 shrink-0 rounded-full bg-surface-secondary" />
            </div>
          ))}
        </section>
      </div>
    </DashboardLayout>
  );
}
