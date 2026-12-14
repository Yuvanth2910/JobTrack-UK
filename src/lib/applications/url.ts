import type { ApplicationFilters } from "@/lib/types/application";

export function buildApplicationsUrl(
  filters: ApplicationFilters,
  page: number = filters.page,
): string {
  const params = new URLSearchParams();

  if (filters.search) {
    params.set("search", filters.search);
  }

  if (filters.status !== "all") {
    params.set("status", filters.status);
  }

  if (filters.type !== "all") {
    params.set("type", filters.type);
  }

  if (filters.sort !== "newest") {
    params.set("sort", filters.sort);
  }

  if (page > 1) {
    params.set("page", String(page));
  }

  const queryString = params.toString();

  return queryString ? `/applications?${queryString}` : "/applications";
}
