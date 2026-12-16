import {
  BriefcaseBusiness,
  TrendingUp,
  CalendarCheck,
  Trophy,
  Clock3,
  Info,
} from "lucide-react";

import type {
  CareerInsightsOverview as Overview,
} from "@/lib/ai/career-insights/context";

interface CareerInsightsOverviewProps {
  overview: Overview;
}

const statusColours = {
  Applied: "bg-slate-500",
  "Under Review": "bg-amber-500",
  Interview: "bg-blue-500",
  Offer: "bg-emerald-500",
  Rejected: "bg-red-500",
  Withdrawn: "bg-slate-400",
};

export function CareerInsightsOverview({
  overview,
}: CareerInsightsOverviewProps) {
  const { summary, statusCounts } = overview;

  const stats = [
    {
      label: "Total applications",
      value: summary.totalApplications,
      icon: BriefcaseBusiness,
      colour: "text-primary",
    },
    {
      label: "Response rate",
      value:
        summary.totalApplications === 0
          ? "—"
          : `${summary.responseRate}%`,
      icon: TrendingUp,
      colour: "text-success",
    },
    {
      label: "Current interviews",
      value: summary.interviews,
      icon: CalendarCheck,
      colour: "text-primary",
    },
    {
      label: "Current offers",
      value: summary.offers,
      icon: Trophy,
      colour: "text-success",
    },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-lg font-semibold text-foreground">
          Your application overview
        </h2>

        <p className="text-xs text-muted">
          As of {overview.asOfDate}
        </p>
      </div>

      <div className="grid grid-cols-2 gap-4 xl:grid-cols-4">
        {stats.map((stat) => {
          const Icon = stat.icon;

          return (
            <article
              key={stat.label}
              className="rounded-2xl border border-border bg-surface p-4 sm:p-5"
            >
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs font-medium text-muted sm:text-sm">
                  {stat.label}
                </p>

                <Icon
                  className={`size-5 shrink-0 ${stat.colour}`}
                />
              </div>

              <p className="mt-4 text-2xl font-bold tabular-nums text-foreground sm:text-3xl">
                {stat.value}
              </p>
            </article>
          );
        })}
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <section className="rounded-2xl border border-border bg-surface p-5 sm:p-6">
          <h3 className="font-semibold text-foreground">
            Application status distribution
          </h3>

          <div className="mt-5 space-y-4">
            {Object.entries(statusCounts).map(
              ([status, count]) => {
                const percentage =
                  summary.totalApplications > 0
                    ? (count / summary.totalApplications) * 100
                    : 0;

                return (
                  <div key={status}>
                    <div className="flex items-center justify-between gap-2 text-sm">
                      <span className="text-muted">
                        {status}
                      </span>

                      <span className="font-medium tabular-nums text-foreground">
                        {count}
                      </span>
                    </div>

                    <div
                      role="progressbar"
                      aria-label={`${status} share of applications`}
                      aria-valuemin={0}
                      aria-valuemax={100}
                      aria-valuenow={Math.round(percentage)}
                      className="mt-2 h-2.5 overflow-hidden rounded-full bg-surface-secondary"
                    >
                      <div
                        className={`h-full rounded-full ${statusColours[status as keyof typeof statusColours]}`}
                        style={{
                          width: `${percentage}%`,
                        }}
                      />
                    </div>
                  </div>
                );
              }
            )}
          </div>
        </section>

        <section className="rounded-2xl border border-border bg-surface p-5 sm:p-6">
          <h3 className="flex items-center gap-2 font-semibold text-foreground">
            <Clock3 className="size-5 text-warning" />
            Follow-up opportunities
          </h3>

          <p className="mt-5 text-4xl font-bold tabular-nums text-foreground">
            {overview.followUpCount}
          </p>

          <p className="mt-3 text-sm leading-relaxed text-muted">
            Applications marked Applied or Under Review
            for at least{" "}
            {overview.followUpThresholdDays} days.
          </p>

          <div className="mt-5 rounded-xl bg-surface-secondary p-4">
            <div className="flex justify-between gap-2 text-sm">
              <span className="text-muted">
                Total awaiting response
              </span>

              <span className="font-semibold text-foreground">
                {summary.awaitingResponse}
              </span>
            </div>
          </div>

          <p className="mt-4 text-xs leading-relaxed text-muted">
            Review employer instructions before following up.
            These opportunities are based on application age,
            not confirmed recruiter deadlines.
          </p>
        </section>
      </div>

      <div className="flex items-start gap-3 rounded-xl border border-border bg-surface-secondary p-4">
        <Info className="mt-0.5 size-4 shrink-0 text-primary" />

        <div className="space-y-2 text-xs leading-relaxed text-muted">
          <p>
            Statistics cover all your tracked applications.
            Detailed AI analysis includes up to 30 recent
            records.
          </p>

          <p>
            Recent records available:{" "}
            {overview.includedApplications}.
            Older records omitted from detailed analysis:{" "}
            {overview.omittedApplications}.
          </p>

          <p>
            Response rate is the percentage of applications
            currently marked Interview, Offer or Rejected.
            It is not a verified employer communication rate.
          </p>
        </div>
      </div>
    </div>
  );
}
