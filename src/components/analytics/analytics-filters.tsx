"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";

import {
  CalendarDays,
  LoaderCircle,
} from "lucide-react";

import type {
  AnalyticsRange,
  AnalyticsDateRange,
} from "@/lib/types/analytics";

interface AnalyticsFiltersProps {
  range: AnalyticsRange;
  dateRange: AnalyticsDateRange;
}

const rangeOptions: {
  label: string;
  value: AnalyticsRange;
}[] = [
  {
    label: "Last 7 days",
    value: "7d",
  },
  {
    label: "Last 30 days",
    value: "30d",
  },
  {
    label: "Last 90 days",
    value: "90d",
  },
  {
    label: "All time",
    value: "all",
  },
];

function formatDate(date: string): string {
  return new Intl.DateTimeFormat("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  }).format(
    new Date(`${date}T00:00:00.000Z`),
  );
}

export function AnalyticsFilters({
  range,
  dateRange,
}: AnalyticsFiltersProps) {
  const router = useRouter();

  const [isPending, startTransition] =
    useTransition();

  function handleRangeChange(
    nextRange: AnalyticsRange,
  ) {
    if (isPending || nextRange === range) {
      return;
    }

    const url =
      nextRange === "all"
        ? "/analytics"
        : `/analytics?range=${nextRange}`;

    startTransition(() => {
      router.push(url, {
        scroll: false,
      });
    });
  }

  const dateLabel = dateRange.startDate
    ? `${formatDate(dateRange.startDate)} – ${formatDate(dateRange.endDate)}`
    : `All applications up to ${formatDate(dateRange.endDate)}`;

  return (
    <section
      aria-label="Analytics date filters"
      aria-busy={isPending}
      className="rounded-2xl border border-border bg-surface p-4 shadow-sm sm:p-5"
    >
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex min-w-0 items-center gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-surface-secondary text-primary">
            <CalendarDays
              size={20}
              aria-hidden="true"
            />
          </div>

          <div className="min-w-0">
            <h2 className="text-sm font-semibold text-foreground">
              Date range
            </h2>

            <p className="mt-1 text-xs text-muted">
              {dateLabel}
            </p>
          </div>
        </div>

        <div
          role="group"
          aria-label="Select analytics date range"
          className="grid w-full grid-cols-2 gap-1 rounded-xl bg-surface-secondary p-1 sm:flex sm:w-auto sm:flex-wrap"
        >
          {rangeOptions.map((option) => {
            const isSelected =
              range === option.value;

            return (
              <button
                key={option.value}
                type="button"
                aria-pressed={isSelected}
                disabled={isPending}
                onClick={() =>
                  handleRangeChange(option.value)
                }
                className={`min-h-10 rounded-lg px-3 py-2 text-xs font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary disabled:cursor-wait disabled:opacity-60 ${
                  isSelected
                    ? "bg-surface text-primary shadow-sm"
                    : "text-muted hover:text-foreground"
                }`}
              >
                {option.label}
              </button>
            );
          })}
        </div>
      </div>

      <div
        role="status"
        aria-live="polite"
        className={
          isPending
            ? "mt-3 flex items-center gap-2 text-xs text-muted"
            : "sr-only"
        }
      >
        {isPending && (
          <>
            <LoaderCircle
              size={15}
              className="animate-spin"
              aria-hidden="true"
            />
            Updating analytics...
          </>
        )}
      </div>
    </section>
  );
}
