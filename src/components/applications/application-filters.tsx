"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";

import {
  Search,
  SlidersHorizontal,
  RotateCcw,
  LoaderCircle,
} from "lucide-react";

import {
  APPLICATION_STATUSES,
  EMPLOYMENT_TYPES,
} from "@/lib/validations/application";

import type {
  ApplicationStatus,
  EmploymentType,
} from "@/lib/validations/application";

import type {
  ApplicationFilters as Filters,
  ApplicationSort,
} from "@/lib/types/application";

import { buildApplicationsUrl } from "@/lib/applications/url";

type ApplicationFiltersProps = {
  filters: Filters;
};

const inputClass =
  "h-11 w-full rounded-xl border border-border bg-background px-3 text-sm text-foreground outline-none transition-colors placeholder:text-muted focus:border-primary focus:ring-2 focus:ring-primary/10";

const labelClass = "mb-2 block text-xs font-semibold text-muted";

export function ApplicationFilters({ filters }: ApplicationFiltersProps) {
  const router = useRouter();

  const [isPending, startTransition] = useTransition();

  const [search, setSearch] = useState(filters.search);

  const [status, setStatus] = useState<ApplicationStatus | "all">(
    filters.status,
  );

  const [type, setType] = useState<EmploymentType | "all">(filters.type);

  const [sort, setSort] = useState<ApplicationSort>(filters.sort);

  const hasFilters =
    search.trim() !== "" ||
    status !== "all" ||
    type !== "all" ||
    sort !== "newest";

  function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (isPending) return;

    const nextFilters: Filters = {
      search: search.trim(),
      status,
      type,
      sort,
      page: 1,
    };

    startTransition(() => {
      router.push(buildApplicationsUrl(nextFilters), { scroll: false });
    });
  }

  function handleReset() {
    setSearch("");
    setStatus("all");
    setType("all");
    setSort("newest");

    startTransition(() => {
      router.push("/applications", {
        scroll: false,
      });
    });
  }

  return (
    <form
      onSubmit={handleSubmit}
      aria-busy={isPending}
      className="border-b border-border p-5"
    >
      <fieldset
        disabled={isPending}
        className="min-w-0 space-y-4 disabled:opacity-70"
      >
        <div className="flex items-center gap-2">
          <SlidersHorizontal size={17} className="text-muted" />

          <h3 className="text-sm font-semibold text-foreground">
            Search and filters
          </h3>
        </div>

        <div>
          <label htmlFor="application-search" className={labelClass}>
            Search applications
          </label>

          <div className="relative">
            <Search
              size={18}
              className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted"
            />

            <input
              id="application-search"
              type="search"
              value={search}
              maxLength={100}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search company or job title..."
              className={`${inputClass} pl-10`}
            />
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          <div>
            <label htmlFor="application-status" className={labelClass}>
              Application status
            </label>

            <select
              id="application-status"
              value={status}
              onChange={(event) =>
                setStatus(event.target.value as ApplicationStatus | "all")
              }
              className={inputClass}
            >
              <option value="all">All statuses</option>

              {APPLICATION_STATUSES.map((value) => (
                <option key={value} value={value}>
                  {value}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="employment-type" className={labelClass}>
              Employment type
            </label>

            <select
              id="employment-type"
              value={type}
              onChange={(event) =>
                setType(event.target.value as EmploymentType | "all")
              }
              className={inputClass}
            >
              <option value="all">All types</option>

              {EMPLOYMENT_TYPES.map((value) => (
                <option key={value} value={value}>
                  {value}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="application-sort" className={labelClass}>
              Sort by
            </label>

            <select
              id="application-sort"
              value={sort}
              onChange={(event) =>
                setSort(event.target.value as ApplicationSort)
              }
              className={inputClass}
            >
              <option value="newest">Newest first</option>

              <option value="oldest">Oldest first</option>
            </select>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-end gap-3">
          <button
            type="button"
            onClick={handleReset}
            disabled={!hasFilters && filters.page === 1}
            className="inline-flex h-10 items-center justify-center gap-2 rounded-xl border border-border px-4 text-sm font-medium text-muted transition-colors hover:bg-surface-secondary hover:text-foreground disabled:cursor-not-allowed disabled:opacity-50"
          >
            <RotateCcw size={15} />
            Reset filters
          </button>

          <button
            type="submit"
            disabled={isPending}
            className="inline-flex h-10 items-center justify-center gap-2 rounded-xl bg-primary px-5 text-sm font-semibold text-primary-foreground transition-colors hover:bg-primary-hover disabled:cursor-not-allowed disabled:opacity-60"
          >
            {isPending ? (
              <LoaderCircle size={16} className="animate-spin" />
            ) : (
              <Search size={16} />
            )}

            {isPending ? "Applying..." : "Apply filters"}
          </button>
        </div>
      </fieldset>

      <span role="status" className="sr-only">
        {isPending ? "Updating applications..." : ""}
      </span>
    </form>
  );
}
