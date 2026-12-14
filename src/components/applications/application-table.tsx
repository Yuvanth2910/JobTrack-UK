import Link from "next/link";

import { Eye, Pencil } from "lucide-react";

import { StatusBadge } from "@/components/dashboard/status-badge";
import { DeleteApplicationButton } from "@/components/applications/delete-application-button";

import type { Application } from "@/lib/types/application";

type ApplicationTableProps = {
  applications: Application[];
};

const actionButtonClass =
  "inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-border text-muted transition-colors hover:border-primary/30 hover:bg-surface-secondary hover:text-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary";

function formatDate(date: string) {
  return new Intl.DateTimeFormat("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(date));
}

function getCompanyInitials(company: string) {
  return company
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((word) => word.charAt(0))
    .join("")
    .toUpperCase();
}

export function ApplicationTable({ applications }: ApplicationTableProps) {
  return (
    <div
          role="region"
          aria-label="Scrollable applications table"
          tabIndex={0}
          className="overflow-x-auto focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-primary"
        >
      <table className="w-full min-w-[950px] text-left">
        {/* Table header */}
        <thead>
          <tr className="border-b border-border bg-surface-secondary">
            <th
              scope="col"
              className="px-5 py-3 text-xs font-semibold text-muted"
            >
              Company & role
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
              Employment type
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

            <th
              scope="col"
              className="px-5 py-3 text-center text-xs font-semibold text-muted"
            >
              Actions
            </th>
          </tr>
        </thead>

        {/* Table records */}
        <tbody>
          {applications.map((application) => (
            <tr
              key={application.id}
              className="border-b border-border transition-colors last:border-0 hover:bg-surface-secondary/60"
            >
              {/* Company and job title */}
              <td className="px-5 py-4">
                <div className="flex items-center gap-3">
                  <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-sm font-bold text-primary dark:bg-blue-500/10">
                    {getCompanyInitials(application.company_name)}
                  </div>

                  <div className="min-w-0">
                    <Link
                      href={`/applications/${application.id}`}
                      className="text-sm font-semibold text-foreground transition-colors hover:text-primary hover:underline"
                    >
                      {application.company_name}
                    </Link>

                    <p className="mt-1 text-xs text-muted">
                      {application.job_title}
                    </p>
                  </div>
                </div>
              </td>

              {/* Location */}
              <td className="px-5 py-4 text-sm text-muted">
                {application.location || "Not specified"}
              </td>

              {/* Employment type */}
              <td className="whitespace-nowrap px-5 py-4 text-sm text-muted">
                {application.employment_type || "Not specified"}
              </td>

              {/* Application date */}
              <td className="whitespace-nowrap px-5 py-4 text-sm text-muted">
                {formatDate(application.application_date)}
              </td>

              {/* Application status */}
              <td className="px-5 py-4">
                <StatusBadge status={application.status} />
              </td>

              {/* Application actions */}
              <td className="px-5 py-4">
                <div className="flex items-center justify-center gap-2">
                  {/* View application */}
                  <Link
                    href={`/applications/${application.id}`}
                    title="View application"
                    aria-label={`View application for ${application.company_name}`}
                    className={actionButtonClass}
                  >
                    <Eye size={16} aria-hidden="true" />
                  </Link>

                  {/* Edit application */}
                  <Link
                    href={`/applications/${application.id}/edit`}
                    title="Edit application"
                    aria-label={`Edit application for ${application.company_name}`}
                    className={actionButtonClass}
                  >
                    <Pencil size={16} aria-hidden="true" />
                  </Link>

                  {/* Delete application */}
                  <DeleteApplicationButton
                    applicationId={application.id}
                    companyName={application.company_name}
                    variant="icon"
                  />
                </div>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
