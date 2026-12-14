import {
  BriefcaseBusiness,
  TrendingUp,
  CalendarCheck,
  Award,
} from "lucide-react";

import { StatCard } from "@/components/dashboard/stat-card";

import type {
  AnalyticsStatistics,
} from "@/lib/types/analytics";

interface AnalyticsOverviewProps {
  statistics: AnalyticsStatistics;
}

const numberFormatter = new Intl.NumberFormat(
  "en-GB",
);

function formatRate(rate: number): string {
  return `${rate.toFixed(1)}%`;
}

export function AnalyticsOverview({
  statistics,
}: AnalyticsOverviewProps) {
  return (
    <section
      aria-label="Analytics summary"
      className="space-y-4"
    >
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          title="Total applications"
          value={numberFormatter.format(
            statistics.totalApplications,
          )}
          description="Applications in selected period"
          icon={BriefcaseBusiness}
        />

        <StatCard
          title="Response rate"
          value={formatRate(
            statistics.responseRate,
          )}
          description="Estimated from current statuses"
          icon={TrendingUp}
        />

        <StatCard
          title="Interview rate"
          value={formatRate(
            statistics.interviewRate,
          )}
          description="Currently at interview stage"
          icon={CalendarCheck}
        />

        <StatCard
          title="Offer rate"
          value={formatRate(
            statistics.offerRate,
          )}
          description="Currently at offer stage"
          icon={Award}
        />
      </div>

      <div className="rounded-2xl border border-border bg-surface p-4 shadow-sm sm:p-5">
        <h2 className="text-sm font-semibold text-foreground">
          Application outcomes
        </h2>

        <div className="mt-4 grid grid-cols-2 gap-4 lg:grid-cols-4">
          <div className="min-w-0">
            <p className="text-xs font-medium text-muted">
              Awaiting response
            </p>

            <p className="mt-2 text-xl font-bold text-foreground">
              {numberFormatter.format(
                statistics.awaitingResponse,
              )}
            </p>
          </div>

          <div className="min-w-0">
            <p className="text-xs font-medium text-muted">
              Responses received (est.)
            </p>

            <p className="mt-2 text-xl font-bold text-primary">
              {numberFormatter.format(
                statistics.respondedApplications,
              )}
            </p>
          </div>

          <div className="min-w-0">
            <p className="text-xs font-medium text-muted">
              Rejected
            </p>

            <p className="mt-2 text-xl font-bold text-danger">
              {numberFormatter.format(
                statistics.rejected,
              )}
            </p>

            <p className="mt-1 text-xs text-muted">
              {formatRate(
                statistics.rejectionRate,
              )} rejection rate
            </p>
          </div>

          <div className="min-w-0">
            <p className="text-xs font-medium text-muted">
              Withdrawn
            </p>

            <p className="mt-2 text-xl font-bold text-foreground">
              {numberFormatter.format(
                statistics.withdrawn,
              )}
            </p>
          </div>
        </div>
      </div>

      <p className="text-xs leading-5 text-muted">
        Analytics are calculated using application
        dates and current application statuses.
        Response, interview and offer rates do not
        represent historical recruitment events.
      </p>
    </section>
  );
}
