import { DashboardLayout } from "@/components/layout/dashboard-layout";

export function AnalyticsSkeleton() {
  return (
    <DashboardLayout loading>
      <div
        role="status"
        aria-label="Loading analytics"
        aria-busy="true"
        className="mx-auto max-w-7xl space-y-6"
      >
        <span className="sr-only">
          Loading your application analytics...
        </span>

        <div
          aria-hidden="true"
          className="space-y-6 motion-safe:animate-pulse"
        >
          {/* Page heading */}
          <div className="space-y-3">
            <div className="h-8 w-64 max-w-full rounded-lg bg-surface-secondary" />

            <div className="h-4 w-96 max-w-full rounded-lg bg-surface-secondary" />
          </div>

          {/* Date filters */}
          <div className="rounded-2xl border border-border bg-surface p-5">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <div className="h-10 w-10 rounded-xl bg-surface-secondary" />

                <div className="space-y-2">
                  <div className="h-4 w-24 rounded bg-surface-secondary" />

                  <div className="h-3 w-36 rounded bg-surface-secondary" />
                </div>
              </div>

              <div className="h-11 w-80 max-w-full rounded-xl bg-surface-secondary" />
            </div>
          </div>

          {/* Summary cards */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {Array.from({ length: 4 }).map(
              (_, index) => (
                <div
                  key={index}
                  className="rounded-2xl border border-border bg-surface p-5"
                >
                  <div className="flex items-center justify-between gap-3">
                    <div className="h-4 w-28 rounded bg-surface-secondary" />

                    <div className="h-10 w-10 rounded-xl bg-surface-secondary" />
                  </div>

                  <div className="mt-5 h-9 w-20 rounded-lg bg-surface-secondary" />

                  <div className="mt-3 h-3 w-36 max-w-full rounded bg-surface-secondary" />
                </div>
              ),
            )}
          </div>

          {/* Application outcomes */}
          <div className="rounded-2xl border border-border bg-surface p-5">
            <div className="h-4 w-40 rounded bg-surface-secondary" />

            <div className="mt-5 grid grid-cols-2 gap-4 lg:grid-cols-4">
              {Array.from({ length: 4 }).map(
                (_, index) => (
                  <div
                    key={index}
                    className="space-y-3"
                  >
                    <div className="h-3 w-24 max-w-full rounded bg-surface-secondary" />

                    <div className="h-6 w-12 rounded bg-surface-secondary" />
                  </div>
                ),
              )}
            </div>
          </div>

          {/* Chart placeholders */}
          <div className="grid grid-cols-1 gap-6 2xl:grid-cols-2">
            {Array.from({ length: 4 }).map(
              (_, index) => (
                <div
                  key={index}
                  className="min-w-0 rounded-2xl border border-border bg-surface p-6"
                >
                  <div className="h-5 w-40 max-w-full rounded bg-surface-secondary" />

                  <div className="mt-3 h-3 w-56 max-w-full rounded bg-surface-secondary" />

                  <div className="mt-6 h-56 rounded-xl bg-surface-secondary" />
                </div>
              ),
            )}
          </div>
        </div>
      </div>
    </DashboardLayout>
  );
}
