import "server-only";

import { z } from "zod";

import { requireAuth } from "@/lib/auth";

import {
  APPLICATION_STATUSES,
  EMPLOYMENT_TYPES,
} from "@/lib/validations/application";

import type {
  Application,
  ApplicationFilters,
  PaginatedApplications,
} from "@/lib/types/application";

const PAGE_SIZE = 10;

const applicationIdSchema = z.uuid();

type SearchParams = Record<
  string,
  string | string[] | undefined
>;

function getParam(
  value: string | string[] | undefined,
): string {
  return Array.isArray(value)
    ? (value[0] ?? "")
    : (value ?? "");
}

/**
 * Convert URL search parameters into validated filters.
 */
export function parseApplicationFilters(
  params: SearchParams,
): ApplicationFilters {
  const search = getParam(params.search)
    .trim()
    .slice(0, 100);

  const status = APPLICATION_STATUSES.find(
    (value) => value === getParam(params.status),
  );

  const type = EMPLOYMENT_TYPES.find(
    (value) => value === getParam(params.type),
  );

  const sort =
    getParam(params.sort) === "oldest"
      ? "oldest"
      : "newest";

  const rawPage = getParam(params.page);
  const requestedPage = Number(rawPage);

  const page =
    /^\d+$/.test(rawPage) &&
    Number.isSafeInteger(requestedPage) &&
    requestedPage > 0
      ? Math.min(requestedPage, 100000)
      : 1;

  return {
    search,
    status: status ?? "all",
    type: type ?? "all",
    sort,
    page,
  };
}

/**
 * Escape PostgreSQL LIKE characters and quote
 * the value for PostgREST filter syntax.
 */
function createSearchPattern(search: string): string {
  const escapedSearch = search.replace(
    /[\\%_]/g,
    "\\$&",
  );

  const pattern = `%${escapedSearch}%`;

  return `"${pattern
    .replace(/\\/g, "\\\\")
    .replace(/"/g, '\\"')}"`;
}

/**
 * Retrieve applications belonging to the
 * currently authenticated user.
 */
export async function getApplications(
  filters: ApplicationFilters,
): Promise<PaginatedApplications> {
  const { supabase, userId } = await requireAuth();

  function buildQuery(countOnly = false) {
    let query = supabase
      .from("applications")
      .select("*", {
        count: "exact",
        head: countOnly,
      })
      .eq("user_id", userId);

    if (filters.search) {
      const pattern = createSearchPattern(
        filters.search,
      );

      query = query.or(
        `company_name.ilike.${pattern},job_title.ilike.${pattern}`,
      );
    }

    if (filters.status !== "all") {
      query = query.eq(
        "status",
        filters.status,
      );
    }

    if (filters.type !== "all") {
      query = query.eq(
        "employment_type",
        filters.type,
      );
    }

    return query;
  }

  // Count matching records before requesting a range.
  const countResult = await buildQuery(true);

  if (countResult.error) {
    console.error("Application count failed:", {
      code: countResult.error.code,
    });

    throw new Error(
      "Unable to load your applications. Please try again.",
    );
  }

  const totalCount = countResult.count ?? 0;

  const totalPages = Math.max(
    1,
    Math.ceil(totalCount / PAGE_SIZE),
  );

  const currentPage = Math.max(
    1,
    Math.min(filters.page, totalPages),
  );

  // Avoid unnecessary range queries for empty results.
  if (totalCount === 0) {
    return {
      applications: [],
      totalCount: 0,
      totalPages: 1,
      currentPage: 1,
      pageSize: PAGE_SIZE,
    };
  }

  const ascending = filters.sort === "oldest";

  const from = (currentPage - 1) * PAGE_SIZE;
  const to = from + PAGE_SIZE - 1;

  const result = await buildQuery()
    .order("application_date", { ascending })
    .order("created_at", { ascending })
    .order("id", { ascending })
    .range(from, to);

  if (result.error) {
    console.error("Application retrieval failed:", {
      code: result.error.code,
    });

    throw new Error(
      "Unable to load your applications. Please try again.",
    );
  }

  return {
    applications: (result.data ?? []) as Application[],
    totalCount,
    totalPages,
    currentPage,
    pageSize: PAGE_SIZE,
  };
}

/**
 * Retrieve an individual application belonging to
 * the currently authenticated user.
 */
export async function getApplicationById(
  id: string,
): Promise<Application | null> {
  const { supabase, userId } = await requireAuth();

  const validation = applicationIdSchema.safeParse(id);

  if (!validation.success) {
    return null;
  }

  const { data, error } = await supabase
    .from("applications")
    .select("*")
    .eq("id", validation.data)
    .eq("user_id", userId)
    .maybeSingle();

  if (error) {
    console.error(
      "Individual application retrieval failed:",
      {
        code: error.code,
      },
    );

    throw new Error(
      "Unable to load this application. Please try again.",
    );
  }

  return data ? (data as Application) : null;
}
