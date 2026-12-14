import { BriefcaseBusiness } from "lucide-react";

import type {
  EmploymentBreakdown as EmploymentBreakdownItem,
  EmploymentCategory,
} from "@/lib/types/analytics";

interface EmploymentBreakdownProps {
  breakdown: EmploymentBreakdownItem[];
}

const employmentColors: Record<
  EmploymentCategory,
  string
> = {
  "Full-time": "bg-blue-500",
  "Part-time": "bg-purple-500",
  Internship: "bg-amber-500",
  Contract: "bg-teal-500",
  Placement: "bg-indigo-500",
  "Not specified": "bg-slate-400",
};

export function EmploymentBreakdown({
  breakdown,
}: EmploymentBreakdownProps) {
  const total = breakdown.reduce(
    (sum, item) => sum + item.count,
    0,
  );

  return (
    <section
      aria-label="Employment type breakdown"
      className="min-w-0 rounded-2xl border border-border bg-surface p-5 shadow-sm sm:p-6"
    >
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 className="font-semibold text-foreground">
            Employment type breakdown
          </h2>

          <p className="mt-1 text-xs text-muted">
            Applications grouped by employment type.
          </p>
        </div>

        <BriefcaseBusiness
          size={21}
          className="shrink-0 text-primary"
          aria-hidden="true"
        />
      </div>

      <ul className="mt-6 space-y-5">
        {breakdown.map((item) => (
          <li key={item.type}>
            <div className="flex items-center justify-between gap-3">
              <span className="text-sm font-medium text-foreground">
                {item.type}
              </span>

              <div className="flex shrink-0 items-center gap-3">
                <span className="text-sm font-semibold text-foreground">
                  {item.count}
                </span>

                <span className="w-12 text-right text-xs text-muted">
                  {item.percentage.toFixed(1)}%
                </span>
              </div>
            </div>

            <div
              aria-hidden="true"
              className="mt-2 h-2 overflow-hidden rounded-full bg-surface-secondary"
            >
              <div
                className={`h-full rounded-full ${employmentColors[item.type]}`}
                style={{
                  width: `${item.percentage}%`,
                }}
              />
            </div>
          </li>
        ))}
      </ul>

      <div className="mt-6 flex items-center justify-between border-t border-border pt-4">
        <span className="text-xs font-medium text-muted">
          Total applications
        </span>

        <span className="text-sm font-bold text-foreground">
          {total}
        </span>
      </div>
    </section>
  );
}
