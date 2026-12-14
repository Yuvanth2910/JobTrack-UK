import Link from "next/link";

import {
  ArrowLeft,
  MapPin,
  BriefcaseBusiness,
  CalendarDays,
  Wallet,
  ExternalLink,
  FileText,
  Clock,
  Pencil,
  type LucideIcon,
} from "lucide-react";

import { StatusBadge } from "@/components/dashboard/status-badge";
import { DeleteApplicationButton } from "@/components/applications/delete-application-button";

import type { Application } from "@/lib/types/application";

type ApplicationDetailsProps = {
  application: Application;
};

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

function getSafeJobUrl(value: string | null): string | null {
  if (!value) return null;

  try {
    const url = new URL(value);

    if (url.protocol === "https:" || url.protocol === "http:") {
      return url.href;
    }

    return null;
  } catch {
    return null;
  }
}

type InformationItemProps = {
  icon: LucideIcon;
  label: string;
  value: string;
};

function InformationItem({ icon: Icon, label, value }: InformationItemProps) {
  return (
    <div className="flex items-start gap-3">
      <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-surface-secondary text-muted">
        <Icon size={20} />
      </div>

      <div className="min-w-0">
        <dt className="text-xs font-medium text-muted">{label}</dt>

        <dd className="mt-1 break-words text-sm font-semibold text-foreground">
          {value}
        </dd>
      </div>
    </div>
  );
}

export function ApplicationDetails({ application }: ApplicationDetailsProps) {
  const jobUrl = getSafeJobUrl(application.job_url);

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      {/* Back navigation */}
      <Link
        href="/applications"
        className="inline-flex items-center gap-2 text-sm font-medium text-muted transition-colors hover:text-foreground"
      >
        <ArrowLeft size={17} />
        Back to applications
      </Link>

      {/* Application header */}
      <section className="rounded-2xl border border-border bg-surface p-5 shadow-sm sm:p-7">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex min-w-0 items-center gap-4">
            <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl bg-blue-50 text-xl font-bold text-primary dark:bg-blue-500/10">
              {getCompanyInitials(application.company_name)}
            </div>

            <div className="min-w-0">
              <h1 className="break-words text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
                {application.company_name}
              </h1>

              <p className="mt-1 break-words text-sm text-muted sm:text-base">
                {application.job_title}
              </p>
            </div>
          </div>

          {/* Application actions */}
          <div className="flex flex-wrap items-center gap-3">
            <StatusBadge status={application.status} />

            <Link
              href={`/applications/${application.id}/edit`}
              className="inline-flex h-10 items-center justify-center gap-2 rounded-xl border border-border px-4 text-sm font-semibold text-foreground transition-colors hover:bg-surface-secondary"
            >
              <Pencil size={16} />
              Edit application
            </Link>

            <DeleteApplicationButton
              applicationId={application.id}
              companyName={application.company_name}
            />
          </div>
        </div>
      </section>

      {/* Application information */}
      <section className="rounded-2xl border border-border bg-surface shadow-sm">
        <div className="border-b border-border px-5 py-5 sm:px-7">
          <h2 className="font-semibold text-foreground">
            Application information
          </h2>

          <p className="mt-1 text-xs text-muted">
            Key details about this job opportunity.
          </p>
        </div>

        <dl className="grid gap-6 p-5 sm:grid-cols-2 sm:p-7">
          <InformationItem
            icon={MapPin}
            label="Location"
            value={application.location || "Not specified"}
          />

          <InformationItem
            icon={BriefcaseBusiness}
            label="Employment type"
            value={application.employment_type || "Not specified"}
          />

          <InformationItem
            icon={CalendarDays}
            label="Application date"
            value={formatDate(application.application_date)}
          />

          <InformationItem
            icon={Wallet}
            label="Salary"
            value={application.salary || "Not specified"}
          />
        </dl>
      </section>

      {/* Job posting */}
      <section className="rounded-2xl border border-border bg-surface shadow-sm">
        <div className="border-b border-border px-5 py-5 sm:px-7">
          <h2 className="font-semibold text-foreground">Job posting</h2>

          <p className="mt-1 text-xs text-muted">
            Access the original job listing.
          </p>
        </div>

        <div className="p-5 sm:p-7">
          {jobUrl ? (
            <a
              href={jobUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex max-w-full items-center gap-2 text-sm font-semibold text-primary hover:text-primary-hover hover:underline"
            >
              <ExternalLink size={17} className="shrink-0" />
              View original job posting
            </a>
          ) : (
            <p className="text-sm text-muted">
              No valid job posting URL has been provided.
            </p>
          )}
        </div>
      </section>

      {/* Application notes */}
      <section className="rounded-2xl border border-border bg-surface shadow-sm">
        <div className="flex items-center gap-3 border-b border-border px-5 py-5 sm:px-7">
          <FileText size={20} className="text-muted" />

          <div>
            <h2 className="font-semibold text-foreground">Application notes</h2>

            <p className="mt-1 text-xs text-muted">
              Additional information about your application.
            </p>
          </div>
        </div>

        <div className="p-5 sm:p-7">
          {application.notes?.trim() ? (
            <div className="whitespace-pre-wrap break-words rounded-xl bg-surface-secondary p-4 text-sm leading-7 text-foreground">
              {application.notes}
            </div>
          ) : (
            <p className="text-sm text-muted">No notes have been added yet.</p>
          )}
        </div>
      </section>

      {/* Record timestamps */}
      <div className="flex flex-wrap items-center gap-x-6 gap-y-2 px-1 text-xs text-muted">
        <div className="flex items-center gap-2">
          <Clock size={14} />
          Created: {formatDate(application.created_at)}
        </div>

        <div>Last updated: {formatDate(application.updated_at)}</div>
      </div>
    </div>
  );
}
