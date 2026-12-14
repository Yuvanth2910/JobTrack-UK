import Link from "next/link";
import { BriefcaseBusiness, Plus } from "lucide-react";

import { StatusBadge } from "./status-badge";

import type { RecentApplication } from "@/lib/types/dashboard";

interface RecentApplicationsProps {
  applications: RecentApplication[];
}

function getCompanyInitials(companyName: string): string {
  return companyName
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((word) => word.charAt(0).toUpperCase())
    .join("");
}

function formatDate(date: string): string {
  return new Intl.DateTimeFormat("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(date));
}

export function RecentApplications({ applications }: RecentApplicationsProps) {
  return (
    <section className="overflow-hidden rounded-2xl border border-border bg-surface shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border px-5 py-5">
        <div>
          <h2 className="font-semibold text-foreground">Recent applications</h2>

          <p className="mt-1 text-xs text-muted">
            Keep track of your latest opportunities.
          </p>
        </div>

        <Link
          href="/applications"
          className="text-sm font-semibold text-primary hover:text-primary-hover"
        >
          View all
        </Link>
      </div>

      {applications.length === 0 ? (
        <div className="flex flex-col items-center px-6 py-12 text-center">
          <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-blue-50 text-primary dark:bg-blue-500/10">
            <BriefcaseBusiness size={26} />
          </div>

          <h3 className="mt-4 font-semibold text-foreground">
            No applications yet
          </h3>

          <p className="mt-2 max-w-sm text-sm text-muted">
            Start tracking your job search by adding your first application.
          </p>

          <Link
            href="/applications/new"
            className="mt-5 inline-flex h-10 items-center gap-2 rounded-xl bg-primary px-4 text-sm font-semibold text-primary-foreground transition-colors hover:bg-primary-hover"
          >
            <Plus size={16} />
            Add application
          </Link>
        </div>
      ) : (
        <div
          role="region"
          aria-label="Scrollable recent applications table"
          tabIndex={0}
          className="overflow-x-auto focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-primary"
        >
          <table className="w-full min-w-[650px] text-left">
            <thead>
              <tr className="border-b border-border bg-surface-secondary">
                <th
                  scope="col"
                  className="px-5 py-3 text-xs font-semibold text-muted"
                >
                  Company &amp; role
                </th>

                <th
                  scope="col"
                  className="px-5 py-3 text-xs font-semibold text-muted"
                >
                  Location
                </th>

                <th
                  scope="col"
                  className="px-5 py-3 text-xs font-semibold text-muted"
                >
                  Applied date
                </th>

                <th
                  scope="col"
                  className="px-5 py-3 text-xs font-semibold text-muted"
                >
                  Status
                </th>
              </tr>
            </thead>

            <tbody>
              {applications.map((application) => (
                <tr
                  key={application.id}
                  className="border-b border-border last:border-0 hover:bg-surface-secondary/60"
                >
                  <td className="px-5 py-4">
                    <div className="flex items-center gap-3">
                      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-blue-50 font-bold text-primary dark:bg-blue-500/10">
                        {getCompanyInitials(application.company_name)}
                      </div>

                      <div>
                        <Link
                          href={`/applications/${application.id}`}
                          className="text-sm font-semibold text-foreground transition-colors hover:text-primary"
                        >
                          {application.company_name}
                        </Link>

                        <p className="mt-1 text-xs text-muted">
                          {application.job_title}
                        </p>
                      </div>
                    </div>
                  </td>

                  <td className="px-5 py-4 text-sm text-muted">
                    {application.location || "Not specified"}
                  </td>

                  <td className="whitespace-nowrap px-5 py-4 text-sm text-muted">
                    {formatDate(application.application_date)}
                  </td>

                  <td className="px-5 py-4">
                    <StatusBadge status={application.status} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
