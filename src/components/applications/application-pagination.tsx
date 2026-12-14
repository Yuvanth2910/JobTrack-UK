import Link from "next/link";

import { ChevronLeft, ChevronRight } from "lucide-react";

import type { ApplicationFilters } from "@/lib/types/application";

import { buildApplicationsUrl } from "@/lib/applications/url";

type ApplicationPaginationProps = {
  filters: ApplicationFilters;
  currentPage: number;
  totalPages: number;
  totalCount: number;
  pageSize: number;
};

const buttonClass =
  "inline-flex h-9 items-center justify-center gap-1 rounded-lg border border-border px-3 text-sm font-medium transition-colors";

export function ApplicationPagination({
  filters,
  currentPage,
  totalPages,
  totalCount,
  pageSize,
}: ApplicationPaginationProps) {
  if (totalCount === 0) {
    return null;
  }

  const firstRecord = (currentPage - 1) * pageSize + 1;

  const lastRecord = Math.min(currentPage * pageSize, totalCount);

  const hasPrevious = currentPage > 1;
  const hasNext = currentPage < totalPages;

  return (
    <div className="flex flex-col gap-4 border-t border-border px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
      <p className="text-sm text-muted">
        Showing{" "}
        <span className="font-medium text-foreground">
          {firstRecord}–{lastRecord}
        </span>{" "}
        of <span className="font-medium text-foreground">{totalCount}</span>{" "}
        {totalCount === 1 ? "application" : "applications"}
      </p>

      <nav
        aria-label="Applications pagination"
        className="flex flex-wrap items-center gap-2"
      >
        {hasPrevious ? (
          <Link
            href={buildApplicationsUrl(filters, currentPage - 1)}
            scroll={false}
            className={`${buttonClass} text-foreground hover:bg-surface-secondary`}
          >
            <ChevronLeft size={16} />
            Previous
          </Link>
        ) : (
          <span
            aria-disabled="true"
            className={`${buttonClass} cursor-not-allowed text-muted opacity-50`}
          >
            <ChevronLeft size={16} />
            Previous
          </span>
        )}

        <span
          aria-current="page"
          className="px-2 text-xs font-medium text-muted"
        >
          Page {currentPage} of {totalPages}
        </span>

        {hasNext ? (
          <Link
            href={buildApplicationsUrl(filters, currentPage + 1)}
            scroll={false}
            className={`${buttonClass} text-foreground hover:bg-surface-secondary`}
          >
            Next
            <ChevronRight size={16} />
          </Link>
        ) : (
          <span
            aria-disabled="true"
            className={`${buttonClass} cursor-not-allowed text-muted opacity-50`}
          >
            Next
            <ChevronRight size={16} />
          </span>
        )}
      </nav>
    </div>
  );
}
