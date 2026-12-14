import { ChartColumnIncreasing } from "lucide-react";

import type {
  MonthlyActivity,
} from "@/lib/types/analytics";

interface ApplicationActivityProps {
  activity: MonthlyActivity[];
}

export function ApplicationActivity({
  activity,
}: ApplicationActivityProps) {
  const total = activity.reduce(
    (sum, month) => sum + month.count,
    0,
  );

  const maxCount = activity.reduce(
    (maximum, month) =>
      Math.max(maximum, month.count),
    1,
  );

  const chartMaximum = Math.max(
    4,
    Math.ceil(maxCount / 4) * 4,
  );

  const ticks = Array.from(
    { length: 5 },
    (_, index) =>
      chartMaximum -
      (chartMaximum / 4) * index,
  );

  return (
    <section
      aria-label="Application activity"
      className="min-w-0 rounded-2xl border border-border bg-surface p-5 shadow-sm sm:p-6"
    >
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 className="font-semibold text-foreground">
            Application activity
          </h2>

          <p className="mt-1 text-xs text-muted">
            Applications submitted each month.
          </p>
        </div>

        <ChartColumnIncreasing
          size={21}
          className="shrink-0 text-primary"
          aria-hidden="true"
        />
      </div>

      {total === 0 ? (
        <div className="flex min-h-56 flex-col items-center justify-center text-center">
          <ChartColumnIncreasing
            size={32}
            className="text-muted"
            aria-hidden="true"
          />

          <p className="mt-3 text-sm font-medium text-foreground">
            No application activity
          </p>

          <p className="mt-1 text-xs text-muted">
            No applications were recorded in this period.
          </p>
        </div>
      ) : (
        <div className="mt-6 flex min-w-0 gap-3">
          <div
            aria-hidden="true"
            className="flex h-52 shrink-0 flex-col justify-between pb-0 text-right text-xs text-muted"
          >
            {ticks.map((tick) => (
              <span key={tick}>{tick}</span>
            ))}
          </div>

          <div
            role="region"
            aria-label="Monthly application activity chart"
            tabIndex={0}
            className="min-w-0 flex-1 overflow-x-auto pb-2 focus-visible:outline-2 focus-visible:outline-primary"
          >
            <div
              className="relative"
              style={{
                minWidth: `${Math.max(
                  240,
                  activity.length * 60,
                )}px`,
              }}
            >
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-x-0 top-0 flex h-52 flex-col justify-between"
              >
                {ticks.map((tick) => (
                  <div
                    key={tick}
                    className="border-t border-dashed border-border"
                  />
                ))}
              </div>

              <ul className="relative flex items-end gap-3 px-2">
                {activity.map((month) => {
                  const height =
                    (month.count / chartMaximum) * 100;

                  return (
                    <li
                      key={month.month}
                      className="flex min-w-12 flex-1 flex-col items-center"
                    >
                      <div className="flex h-52 w-full items-end justify-center">
                        <div
                          className="relative w-full max-w-12 rounded-t-md bg-primary/80 transition-colors hover:bg-primary"
                          style={{
                            height: `${height}%`,
                          }}
                          title={`${month.label}: ${month.count} applications`}
                          aria-hidden="true"
                        >
                          {month.count > 0 && (
                            <span className="absolute inset-x-0 -top-5 text-center text-xs font-semibold text-foreground">
                              {month.count}
                            </span>
                          )}
                        </div>
                      </div>

                      <span
                        aria-hidden="true"
                        className="mt-3 whitespace-nowrap text-xs text-muted"
                      >
                        {month.label}
                      </span>

                      <span className="sr-only">
                        {month.label}: {month.count} applications
                      </span>
                    </li>
                  );
                })}
              </ul>
            </div>
          </div>
        </div>
      )}

      <div className="mt-5 flex items-center justify-between gap-3 border-t border-border pt-4">
        <span className="text-xs font-medium text-muted">
          Applications in selected period
        </span>

        <span className="text-sm font-bold text-foreground">
          {total}
        </span>
      </div>
    </section>
  );
}
