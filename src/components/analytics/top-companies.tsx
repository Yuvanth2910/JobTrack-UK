import { Building2 } from "lucide-react";

import type {
  CompanyBreakdown,
} from "@/lib/types/analytics";

interface TopCompaniesProps {
  companies: CompanyBreakdown[];
}

export function TopCompanies({
  companies,
}: TopCompaniesProps) {
  return (
    <section
      aria-label="Top companies"
      className="min-w-0 rounded-2xl border border-border bg-surface p-5 shadow-sm sm:p-6"
    >
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 className="font-semibold text-foreground">
            Top companies
          </h2>

          <p className="mt-1 text-xs text-muted">
            Your five most-applied-to companies.
          </p>
        </div>

        <Building2
          size={21}
          className="shrink-0 text-primary"
          aria-hidden="true"
        />
      </div>

      {companies.length === 0 ? (
        <div className="flex min-h-56 flex-col items-center justify-center text-center">
          <Building2
            size={32}
            className="text-muted"
            aria-hidden="true"
          />

          <p className="mt-3 text-sm font-medium text-foreground">
            No company data
          </p>

          <p className="mt-1 text-xs text-muted">
            Companies will appear here when you record applications.
          </p>
        </div>
      ) : (
        <ol className="mt-6 space-y-5">
          {companies.map((company, index) => (
            <li
              key={company.company}
              className="flex items-start gap-3"
            >
              <div
                aria-hidden="true"
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-surface-secondary text-sm font-bold text-primary"
              >
                {index + 1}
              </div>

              <div className="min-w-0 flex-1">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="break-words text-sm font-semibold text-foreground">
                      {company.company}
                    </p>

                    <p className="mt-1 text-xs text-muted">
                      {company.percentage.toFixed(1)}% of applications
                    </p>
                  </div>

                  <div className="shrink-0 text-right">
                    <p className="text-sm font-bold text-foreground">
                      {company.count}
                    </p>

                    <p className="text-xs text-muted">
                      {company.count === 1
                        ? "application"
                        : "applications"}
                    </p>
                  </div>
                </div>

                <div
                  aria-hidden="true"
                  className="mt-3 h-1.5 overflow-hidden rounded-full bg-surface-secondary"
                >
                  <div
                    className="h-full rounded-full bg-primary"
                    style={{
                      width: `${company.percentage}%`,
                    }}
                  />
                </div>
              </div>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}
