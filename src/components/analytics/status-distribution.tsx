import { ChartPie } from "lucide-react";

import {
  APPLICATION_STATUSES,
} from "@/lib/validations/application";

import {
  calculatePercentage,
} from "@/lib/analytics/statistics";

import type {
  ApplicationStatus,
} from "@/lib/validations/application";

import type {
  ApplicationStatusCounts,
} from "@/lib/types/dashboard";

interface StatusDistributionProps {
  statusCounts: ApplicationStatusCounts;
}

const statusColors: Record<
  ApplicationStatus,
  string
> = {
  Applied: "#3b82f6",
  "Under Review": "#a855f7",
  Interview: "#f59e0b",
  Offer: "#22c55e",
  Rejected: "#ef4444",
  Withdrawn: "#94a3b8",
};

const RADIUS = 64;
const CIRCUMFERENCE = 2 * Math.PI * RADIUS;

export function StatusDistribution({
  statusCounts,
}: StatusDistributionProps) {
  const total = Object.values(statusCounts).reduce(
    (sum, count) => sum + count,
    0,
  );

  const segments = APPLICATION_STATUSES.map(
    (status, index) => {
      const count = statusCounts[status];

      const previousCount = APPLICATION_STATUSES
        .slice(0, index)
        .reduce(
          (sum, previousStatus) =>
            sum + statusCounts[previousStatus],
          0,
        );

      const length =
        total > 0
          ? (count / total) * CIRCUMFERENCE
          : 0;

      const offset =
        total > 0
          ? (previousCount / total) *
            CIRCUMFERENCE
          : 0;

      return {
        status,
        count,
        length,
        offset,
        color: statusColors[status],
        percentage: calculatePercentage(
          count,
          total,
        ),
      };
    },
  );

  return (
    <section
      aria-label="Status distribution"
      className="min-w-0 rounded-2xl border border-border bg-surface p-5 shadow-sm sm:p-6"
    >
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 className="font-semibold text-foreground">
            Status distribution
          </h2>

          <p className="mt-1 text-xs text-muted">
            Breakdown by current application status.
          </p>
        </div>

        <ChartPie
          size={21}
          className="shrink-0 text-primary"
          aria-hidden="true"
        />
      </div>

      <div className="mt-6 flex flex-col items-center gap-6 sm:flex-row">
        <div className="relative w-44 max-w-full shrink-0">
          <svg
            viewBox="0 0 160 160"
            className="h-auto w-full"
            aria-hidden="true"
          >
            <circle
              cx="80"
              cy="80"
              r={RADIUS}
              fill="none"
              strokeWidth="20"
              className="stroke-surface-secondary"
            />

            {segments
              .filter((segment) => segment.count > 0)
              .map((segment) => (
                <circle
                  key={segment.status}
                  cx="80"
                  cy="80"
                  r={RADIUS}
                  fill="none"
                  stroke={segment.color}
                  strokeWidth="20"
                  strokeDasharray={`${segment.length} ${CIRCUMFERENCE}`}
                  strokeDashoffset={-segment.offset}
                  transform="rotate(-90 80 80)"
                >
                  <title>
                    {segment.status}: {segment.count} applications
                  </title>
                </circle>
              ))}
          </svg>

          <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
            <p className="text-3xl font-bold text-foreground">
              {total}
            </p>

            <p className="text-xs text-muted">
              Applications
            </p>
          </div>
        </div>

        <ul className="w-full min-w-0 flex-1 space-y-3">
          {segments.map((segment) => (
            <li
              key={segment.status}
              className="flex items-center gap-2"
            >
              <span
                aria-hidden="true"
                className="h-2.5 w-2.5 shrink-0 rounded-full"
                style={{
                  backgroundColor: segment.color,
                }}
              />

              <span className="min-w-0 flex-1 text-xs font-medium text-muted">
                {segment.status}
              </span>

              <span className="text-sm font-semibold text-foreground">
                {segment.count}
              </span>

              <span className="w-12 shrink-0 text-right text-xs text-muted">
                {segment.percentage.toFixed(1)}%
              </span>
            </li>
          ))}
        </ul>
      </div>

      {total === 0 && (
        <p className="mt-5 text-center text-xs text-muted">
          No applications in the selected period.
        </p>
      )}
    </section>
  );
}
