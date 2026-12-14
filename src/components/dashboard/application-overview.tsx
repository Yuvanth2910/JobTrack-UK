import Link from "next/link";
import { ArrowUpRight } from "lucide-react";

import { APPLICATION_STATUSES } from "@/lib/validations/application";

import type { ApplicationStatus } from "@/lib/validations/application";

import type { ApplicationStatusCounts } from "@/lib/types/dashboard";

interface ApplicationOverviewProps {
  statusCounts: ApplicationStatusCounts;
}

const statusColors: Record<ApplicationStatus, string> = {
  Applied: "bg-blue-500",
  "Under Review": "bg-purple-500",
  Interview: "bg-amber-500",
  Offer: "bg-green-500",
  Rejected: "bg-red-500",
  Withdrawn: "bg-slate-400",
};

export function ApplicationOverview({
  statusCounts,
}: ApplicationOverviewProps) {
  const totalApplications = Object.values(statusCounts).reduce(
    (total, count) => total + count,
    0,
  );

  return (
    <section className="rounded-2xl border border-border bg-surface p-5 shadow-sm sm:p-6">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h2 className="font-semibold text-foreground">Job search overview</h2>

          <p className="mt-1 text-xs text-muted">
            Your application activity at a glance.
          </p>
        </div>

        <Link
          href="/applications"
          title="View all applications"
          aria-label="View all applications"
          className="rounded-lg p-2 text-muted transition-colors hover:bg-surface-secondary hover:text-primary"
        >
          <ArrowUpRight size={20} />
        </Link>
      </div>

      <div className="mt-6 grid grid-cols-2 gap-x-6 gap-y-7 lg:grid-cols-3 xl:grid-cols-6">
        {APPLICATION_STATUSES.map((status) => {
          const count = statusCounts[status];

          const percentage =
            totalApplications > 0 ? (count / totalApplications) * 100 : 0;

          return (
            <div key={status} className="min-w-0">
              <div className="flex items-center gap-2">
                <span
                  className={`h-2.5 w-2.5 shrink-0 rounded-full ${statusColors[status]}`}
                />

                <span className="text-xs font-medium text-muted">{status}</span>
              </div>

              <div className="mt-2 flex items-end justify-between gap-2">
                <p className="text-2xl font-bold text-foreground">{count}</p>

                <span className="text-xs font-medium text-muted">
                  {Math.round(percentage)}%
                </span>
              </div>

              <div
                role="progressbar"
                aria-label={`${status} applications`}
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={Math.round(percentage)}
                className="mt-3 h-2 overflow-hidden rounded-full bg-surface-secondary"
              >
                <div
                  className={`h-full rounded-full transition-all duration-500 ${statusColors[status]}`}
                  style={{ width: `${percentage}%` }}
                />
              </div>
            </div>
          );
        })}
      </div>

      <div className="mt-6 flex items-center justify-between border-t border-border pt-4">
        <span className="text-xs font-medium text-muted">
          Total applications
        </span>

        <span className="text-sm font-semibold text-foreground">
          {totalApplications}
        </span>
      </div>
    </section>
  );
}
