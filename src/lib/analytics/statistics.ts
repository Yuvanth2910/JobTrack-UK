import {
  EMPLOYMENT_TYPES,
} from "@/lib/validations/application";

import {
  ANALYTICS_RANGES,
} from "@/lib/types/analytics";

import type {
  AnalyticsApplication,
  AnalyticsData,
  AnalyticsDateRange,
  AnalyticsRange,
  AnalyticsStatistics,
  CompanyBreakdown,
  EmploymentBreakdown,
  EmploymentCategory,
  MonthlyActivity,
} from "@/lib/types/analytics";

import type {
  ApplicationStatusCounts,
} from "@/lib/types/dashboard";

const RANGE_DAYS = {
  "7d": 7,
  "30d": 30,
  "90d": 90,
} as const;

const TOP_COMPANIES_LIMIT = 5;

const monthFormatter = new Intl.DateTimeFormat(
  "en-GB",
  {
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  },
);

/**
 * Calculate a percentage rounded to one decimal place.
 */
export function calculatePercentage(
  count: number,
  total: number,
): number {
  if (total <= 0) return 0;

  return Math.round((count / total) * 1000) / 10;
}

/**
 * Validate the requested analytics range.
 */
export function parseAnalyticsRange(
  value: string | string[] | undefined,
): AnalyticsRange {
  const requested = Array.isArray(value)
    ? value[0]
    : value;

  return (
    ANALYTICS_RANGES.find(
      (range) => range === requested,
    ) ?? "all"
  );
}

/**
 * Return the current calendar date in the UK.
 */
export function getLondonDate(
  now: Date = new Date(),
): string {
  const parts = new Intl.DateTimeFormat(
    "en-GB",
    {
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      timeZone: "Europe/London",
    },
  ).formatToParts(now);

  const year = parts.find(
    (part) => part.type === "year",
  )?.value;

  const month = parts.find(
    (part) => part.type === "month",
  )?.value;

  const day = parts.find(
    (part) => part.type === "day",
  )?.value;

  return `${year}-${month}-${day}`;
}

/**
 * Calculate inclusive calendar date boundaries.
 */
export function getAnalyticsDateRange(
  range: AnalyticsRange,
  now: Date = new Date(),
): AnalyticsDateRange {
  const endDate = getLondonDate(now);

  if (range === "all") {
    return {
      startDate: null,
      endDate,
    };
  }

  const start = new Date(
    `${endDate}T00:00:00.000Z`,
  );

  start.setUTCDate(
    start.getUTCDate() - (RANGE_DAYS[range] - 1),
  );

  return {
    startDate: start.toISOString().slice(0, 10),
    endDate,
  };
}

/**
 * Filter applications by their application date.
 */
export function filterAnalyticsApplications(
  applications: AnalyticsApplication[],
  dateRange: AnalyticsDateRange,
): AnalyticsApplication[] {
  return applications.filter((application) => {
    const date = application.application_date;

    return (
      date <= dateRange.endDate &&
      (
        dateRange.startDate === null ||
        date >= dateRange.startDate
      )
    );
  });
}

/**
 * Group applications by their current status.
 */
export function calculateStatusCounts(
  applications: AnalyticsApplication[],
): ApplicationStatusCounts {
  const counts: ApplicationStatusCounts = {
    Applied: 0,
    "Under Review": 0,
    Interview: 0,
    Offer: 0,
    Rejected: 0,
    Withdrawn: 0,
  };

  for (const application of applications) {
    counts[application.status] += 1;
  }

  return counts;
}

/**
 * Calculate summary statistics.
 */
export function calculateAnalyticsStatistics(
  counts: ApplicationStatusCounts,
): AnalyticsStatistics {
  const totalApplications = Object.values(counts)
    .reduce((total, count) => total + count, 0);

  const respondedApplications =
    counts.Interview +
    counts.Offer +
    counts.Rejected;

  return {
    totalApplications,
    respondedApplications,
    awaitingResponse:
      counts.Applied + counts["Under Review"],
    interviews: counts.Interview,
    offers: counts.Offer,
    rejected: counts.Rejected,
    withdrawn: counts.Withdrawn,
    responseRate: calculatePercentage(
      respondedApplications,
      totalApplications,
    ),
    interviewRate: calculatePercentage(
      counts.Interview,
      totalApplications,
    ),
    offerRate: calculatePercentage(
      counts.Offer,
      totalApplications,
    ),
    rejectionRate: calculatePercentage(
      counts.Rejected,
      totalApplications,
    ),
  };
}

/**
 * Group applications by calendar month.
 *
 * Include months with zero applications.
 */
export function calculateMonthlyActivity(
  applications: AnalyticsApplication[],
  dateRange: AnalyticsDateRange,
): MonthlyActivity[] {
  const counts = new Map<string, number>();

  let earliestDate = dateRange.startDate;

  for (const application of applications) {
    const date = application.application_date;
    const month = date.slice(0, 7);

    counts.set(
      month,
      (counts.get(month) ?? 0) + 1,
    );

    if (earliestDate === null || date < earliestDate) {
      earliestDate = date;
    }
  }

  if (earliestDate === null) {
    return [];
  }

  const startMonth = earliestDate.slice(0, 7);
  const endMonth = dateRange.endDate.slice(0, 7);

  const cursor = new Date(
    `${startMonth}-01T00:00:00.000Z`,
  );

  const activity: MonthlyActivity[] = [];

  while (cursor.toISOString().slice(0, 7) <= endMonth) {
    const month = cursor.toISOString().slice(0, 7);

    activity.push({
      month,
      label: monthFormatter.format(cursor),
      count: counts.get(month) ?? 0,
    });

    cursor.setUTCMonth(
      cursor.getUTCMonth() + 1,
    );
  }

  return activity;
}

/**
 * Group applications by employment type.
 */
export function calculateEmploymentBreakdown(
  applications: AnalyticsApplication[],
): EmploymentBreakdown[] {
  const categories: EmploymentCategory[] = [
    ...EMPLOYMENT_TYPES,
    "Not specified",
  ];

  const counts = new Map<EmploymentCategory, number>(
    categories.map((category) => [category, 0]),
  );

  for (const application of applications) {
    const type =
      application.employment_type ?? "Not specified";

    counts.set(
      type,
      (counts.get(type) ?? 0) + 1,
    );
  }

  return categories.map((type) => {
    const count = counts.get(type) ?? 0;

    return {
      type,
      count,
      percentage: calculatePercentage(
        count,
        applications.length,
      ),
    };
  });
}

/**
 * Rank companies by application count.
 *
 * Company names are grouped case-insensitively.
 */
export function calculateTopCompanies(
  applications: AnalyticsApplication[],
): CompanyBreakdown[] {
  const companies = new Map<
    string,
    { company: string; count: number }
  >();

  for (const application of applications) {
    const company = application.company_name.trim();

    const key = company.toLowerCase();

    const existing = companies.get(key);

    if (existing) {
      existing.count += 1;
    } else {
      companies.set(key, {
        company,
        count: 1,
      });
    }
  }

  return Array.from(companies.values())
    .sort(
      (first, second) =>
        second.count - first.count ||
        first.company.localeCompare(
          second.company,
          "en-GB",
        ),
    )
    .slice(0, TOP_COMPANIES_LIMIT)
    .map(({ company, count }) => ({
      company,
      count,
      percentage: calculatePercentage(
        count,
        applications.length,
      ),
    }));
}

/**
 * Calculate complete analytics data.
 *
 * Independent of authentication, database and UI.
 */
export function calculateAnalyticsData(
  applications: AnalyticsApplication[],
  range: AnalyticsRange = "all",
  now: Date = new Date(),
): AnalyticsData {
  const dateRange = getAnalyticsDateRange(
    range,
    now,
  );

  const filteredApplications =
    filterAnalyticsApplications(
      applications,
      dateRange,
    );

  const statusCounts = calculateStatusCounts(
    filteredApplications,
  );

  return {
    range,
    dateRange,
    statistics: calculateAnalyticsStatistics(
      statusCounts,
    ),
    statusCounts,
    monthlyActivity: calculateMonthlyActivity(
      filteredApplications,
      dateRange,
    ),
    employmentBreakdown:
      calculateEmploymentBreakdown(
        filteredApplications,
      ),
    topCompanies: calculateTopCompanies(
      filteredApplications,
    ),
  };
}
