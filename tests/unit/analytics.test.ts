import {
  describe,
  expect,
  it,
  vi,
} from "vitest";

import {
  calculatePercentage,
  parseAnalyticsRange,
  getLondonDate,
  getAnalyticsDateRange,
  filterAnalyticsApplications,
  calculateStatusCounts,
  calculateAnalyticsStatistics,
  calculateMonthlyActivity,
  calculateEmploymentBreakdown,
  calculateTopCompanies,
  calculateAnalyticsData,
} from "@/lib/analytics/statistics";

import type {
  AnalyticsApplication,
  AnalyticsRange,
} from "@/lib/types/analytics";

import {
  APPLICATION_STATUSES,
  EMPLOYMENT_TYPES,
} from "@/lib/validations/application";

const NOW = new Date("2026-12-14T12:00:00Z");

function createApplication(
  overrides: Partial<AnalyticsApplication> = {},
): AnalyticsApplication {
  return {
    company_name: "Test Company",
    employment_type: "Full-time",
    application_date: "2026-12-14",
    status: "Applied",
    ...overrides,
  };
}

function createApplications(
  count: number,
  overrides: Partial<AnalyticsApplication> = {},
): AnalyticsApplication[] {
  return Array.from(
    { length: count },
    () => createApplication(overrides),
  );
}

describe("Analytics percentage calculations", () => {
  it("calculates an exact percentage", () => {
    expect(calculatePercentage(25, 100)).toBe(25);
  });

  it("rounds percentages to one decimal place", () => {
    expect(calculatePercentage(1, 3)).toBe(33.3);
    expect(calculatePercentage(2, 3)).toBe(66.7);
  });

  it("returns zero when the total is zero", () => {
    expect(calculatePercentage(0, 0)).toBe(0);
  });

  it("returns zero for a negative total", () => {
    expect(calculatePercentage(1, -1)).toBe(0);
  });

  it("returns zero when the count is zero", () => {
    expect(calculatePercentage(0, 10)).toBe(0);
  });

  it("returns 100 when all applications match", () => {
    expect(calculatePercentage(10, 10)).toBe(100);
  });
});

describe("Analytics range parsing", () => {
  it.each(["7d", "30d", "90d", "all"])(
    "accepts the valid range %s",
    (range) => {
      expect(parseAnalyticsRange(range)).toBe(range);
    },
  );

  it.each(["", "invalid", "365d", "ALL", " 7d "])(
    "falls back to all for invalid range %s",
    (range) => {
      expect(parseAnalyticsRange(range)).toBe("all");
    },
  );

  it("handles an undefined range", () => {
    expect(parseAnalyticsRange(undefined)).toBe("all");
  });

  it("uses the first repeated URL parameter", () => {
    expect(
      parseAnalyticsRange(["30d", "90d"]),
    ).toBe("30d");
  });

  it("handles an empty parameter array", () => {
    expect(parseAnalyticsRange([])).toBe("all");
  });

  it("falls back when the first parameter is invalid", () => {
    expect(
      parseAnalyticsRange(["invalid", "7d"]),
    ).toBe("all");
  });
});

describe("UK calendar dates", () => {
  it("formats a winter date correctly", () => {
    expect(getLondonDate(NOW)).toBe("2026-12-14");
  });

  it("handles British Summer Time", () => {
    expect(
      getLondonDate(
        new Date("2026-07-14T23:30:00Z"),
      ),
    ).toBe("2026-07-15");
  });

  it("handles winter UTC midnight boundaries", () => {
    expect(
      getLondonDate(
        new Date("2026-12-14T23:30:00Z"),
      ),
    ).toBe("2026-12-14");
  });

  it("uses the current time when no date is provided", () => {
    vi.useFakeTimers();

    try {
      vi.setSystemTime(NOW);

      expect(getLondonDate()).toBe("2026-12-14");
    } finally {
      vi.useRealTimers();
    }
  });
});

describe("Analytics date ranges", () => {
  const ranges: {
    range: AnalyticsRange;
    startDate: string | null;
  }[] = [
    { range: "7d", startDate: "2026-12-08" },
    { range: "30d", startDate: "2026-11-15" },
    { range: "90d", startDate: "2026-09-16" },
    { range: "all", startDate: null },
  ];

  it.each(ranges)(
    "calculates the $range range",
    ({ range, startDate }) => {
      expect(
        getAnalyticsDateRange(range, NOW),
      ).toEqual({
        startDate,
        endDate: "2026-12-14",
      });
    },
  );

  it("handles a range crossing a year boundary", () => {
    expect(
      getAnalyticsDateRange(
        "7d",
        new Date("2026-01-03T12:00:00Z"),
      ),
    ).toEqual({
      startDate: "2025-12-28",
      endDate: "2026-01-03",
    });
  });

  it("handles leap-year dates", () => {
    expect(
      getAnalyticsDateRange(
        "7d",
        new Date("2028-03-03T12:00:00Z"),
      ),
    ).toEqual({
      startDate: "2028-02-26",
      endDate: "2028-03-03",
    });
  });

  it("uses the current date by default", () => {
    vi.useFakeTimers();

    try {
      vi.setSystemTime(NOW);

      expect(
        getAnalyticsDateRange("7d"),
      ).toEqual({
        startDate: "2026-12-08",
        endDate: "2026-12-14",
      });
    } finally {
      vi.useRealTimers();
    }
  });
});

describe("Analytics application filtering", () => {
  const applications = [
    createApplication({
      application_date: "2026-12-07",
    }),
    createApplication({
      application_date: "2026-12-08",
    }),
    createApplication({
      application_date: "2026-12-10",
    }),
    createApplication({
      application_date: "2026-12-14",
    }),
    createApplication({
      application_date: "2026-12-15",
    }),
  ];

  it("includes both date boundaries", () => {
    const result = filterAnalyticsApplications(
      applications,
      getAnalyticsDateRange("7d", NOW),
    );

    expect(
      result.map((item) => item.application_date),
    ).toEqual([
      "2026-12-08",
      "2026-12-10",
      "2026-12-14",
    ]);
  });

  it("excludes future-dated applications", () => {
    const result = filterAnalyticsApplications(
      applications,
      getAnalyticsDateRange("all", NOW),
    );

    expect(result).toHaveLength(4);

    expect(
      result.some(
        (item) =>
          item.application_date === "2026-12-15",
      ),
    ).toBe(false);
  });

  it("returns an empty array for empty input", () => {
    expect(
      filterAnalyticsApplications(
        [],
        getAnalyticsDateRange("7d", NOW),
      ),
    ).toEqual([]);
  });

  it("returns an empty array when nothing matches", () => {
    expect(
      filterAnalyticsApplications(
        [
          createApplication({
            application_date: "2025-01-01",
          }),
        ],
        getAnalyticsDateRange("7d", NOW),
      ),
    ).toEqual([]);
  });

  it("does not modify the original applications", () => {
    const original = applications.map(
      (application) => ({ ...application }),
    );

    filterAnalyticsApplications(
      applications,
      getAnalyticsDateRange("7d", NOW),
    );

    expect(applications).toEqual(original);
  });
});

describe("Analytics status counts", () => {
  it("initialises all six statuses to zero", () => {
    expect(calculateStatusCounts([])).toEqual({
      Applied: 0,
      "Under Review": 0,
      Interview: 0,
      Offer: 0,
      Rejected: 0,
      Withdrawn: 0,
    });
  });

  it.each(APPLICATION_STATUSES)(
    "counts the %s status correctly",
    (status) => {
      const counts = calculateStatusCounts(
        createApplications(3, { status }),
      );

      expect(counts[status]).toBe(3);

      expect(
        Object.values(counts).reduce(
          (sum, count) => sum + count,
          0,
        ),
      ).toBe(3);
    },
  );

  it("counts mixed application statuses", () => {
    const applications = APPLICATION_STATUSES.map(
      (status) => createApplication({ status }),
    );

    expect(
      calculateStatusCounts(applications),
    ).toEqual({
      Applied: 1,
      "Under Review": 1,
      Interview: 1,
      Offer: 1,
      Rejected: 1,
      Withdrawn: 1,
    });
  });
});

describe("Analytics summary statistics", () => {
  it("calculates all summary statistics correctly", () => {
    expect(
      calculateAnalyticsStatistics({
        Applied: 4,
        "Under Review": 2,
        Interview: 2,
        Offer: 1,
        Rejected: 2,
        Withdrawn: 1,
      }),
    ).toEqual({
      totalApplications: 12,
      respondedApplications: 5,
      awaitingResponse: 6,
      interviews: 2,
      offers: 1,
      rejected: 2,
      withdrawn: 1,
      responseRate: 41.7,
      interviewRate: 16.7,
      offerRate: 8.3,
      rejectionRate: 16.7,
    });
  });

  it("returns zero statistics for an empty dataset", () => {
    const statistics = calculateAnalyticsStatistics(
      calculateStatusCounts([]),
    );

    expect(
      Object.values(statistics).every(
        (value) => value === 0,
      ),
    ).toBe(true);
  });

  it("handles applications awaiting responses", () => {
    const statistics = calculateAnalyticsStatistics(
      calculateStatusCounts(
        createApplications(5),
      ),
    );

    expect(statistics.totalApplications).toBe(5);
    expect(statistics.awaitingResponse).toBe(5);
    expect(statistics.responseRate).toBe(0);
  });

  it("handles a dataset containing only offers", () => {
    const statistics = calculateAnalyticsStatistics(
      calculateStatusCounts(
        createApplications(5, {
          status: "Offer",
        }),
      ),
    );

    expect(statistics.offerRate).toBe(100);
    expect(statistics.responseRate).toBe(100);
    expect(statistics.interviewRate).toBe(0);
  });

  it("does not count withdrawn applications as responses", () => {
    const statistics = calculateAnalyticsStatistics(
      calculateStatusCounts(
        createApplications(5, {
          status: "Withdrawn",
        }),
      ),
    );

    expect(statistics.withdrawn).toBe(5);
    expect(statistics.responseRate).toBe(0);
    expect(statistics.awaitingResponse).toBe(0);
  });
});

describe("Monthly application activity", () => {
  it("groups applications by calendar month", () => {
    const applications = [
      createApplication({
        application_date: "2026-11-05",
      }),
      createApplication({
        application_date: "2026-11-20",
      }),
      createApplication({
        application_date: "2026-12-10",
      }),
    ];

    expect(
      calculateMonthlyActivity(
        applications,
        getAnalyticsDateRange("all", NOW),
      ),
    ).toEqual([
      {
        month: "2026-11",
        label: "Nov 2026",
        count: 2,
      },
      {
        month: "2026-12",
        label: "Dec 2026",
        count: 1,
      },
    ]);
  });

  it("includes months with zero activity", () => {
    const result = calculateMonthlyActivity(
      [
        createApplication({
          application_date: "2026-10-01",
        }),
        createApplication({
          application_date: "2026-12-01",
        }),
      ],
      getAnalyticsDateRange("all", NOW),
    );

    expect(
      result.map((month) => month.count),
    ).toEqual([1, 0, 1]);
  });

  it("orders months chronologically", () => {
    const result = calculateMonthlyActivity(
      [
        createApplication({
          application_date: "2026-12-01",
        }),
        createApplication({
          application_date: "2026-10-01",
        }),
      ],
      getAnalyticsDateRange("all", NOW),
    );

    expect(
      result.map((month) => month.month),
    ).toEqual([
      "2026-10",
      "2026-11",
      "2026-12",
    ]);
  });

  it("returns no months for an empty all-time dataset", () => {
    expect(
      calculateMonthlyActivity(
        [],
        getAnalyticsDateRange("all", NOW),
      ),
    ).toEqual([]);
  });

  it("includes zero-count months for an empty bounded range", () => {
    const result = calculateMonthlyActivity(
      [],
      getAnalyticsDateRange("90d", NOW),
    );

    expect(result).toHaveLength(4);

    expect(
      result.every((month) => month.count === 0),
    ).toBe(true);
  });

  it("handles activity across different years", () => {
    const result = calculateMonthlyActivity(
      [
        createApplication({
          application_date: "2025-12-10",
        }),
        createApplication({
          application_date: "2026-01-10",
        }),
      ],
      {
        startDate: null,
        endDate: "2026-01-15",
      },
    );

    expect(
      result.map((month) => month.month),
    ).toEqual(["2025-12", "2026-01"]);
  });

  it("includes the current month even without recent activity", () => {
    const result = calculateMonthlyActivity(
      [
        createApplication({
          application_date: "2026-10-01",
        }),
      ],
      getAnalyticsDateRange("all", NOW),
    );

    expect(result.at(-1)).toEqual({
      month: "2026-12",
      label: "Dec 2026",
      count: 0,
    });
  });
});

describe("Employment type breakdown", () => {
  it.each(EMPLOYMENT_TYPES)(
    "counts the %s employment type",
    (employmentType) => {
      const result = calculateEmploymentBreakdown(
        createApplications(3, {
          employment_type: employmentType,
        }),
      );

      expect(
        result.find(
          (item) => item.type === employmentType,
        ),
      ).toEqual({
        type: employmentType,
        count: 3,
        percentage: 100,
      });
    },
  );

  it("handles missing employment types", () => {
    const result = calculateEmploymentBreakdown([
      createApplication({
        employment_type: null,
      }),
    ]);

    expect(
      result.find(
        (item) => item.type === "Not specified",
      ),
    ).toEqual({
      type: "Not specified",
      count: 1,
      percentage: 100,
    });
  });

  it("calculates mixed employment percentages", () => {
    const result = calculateEmploymentBreakdown([
      ...createApplications(3),
      createApplication({
        employment_type: "Internship",
      }),
    ]);

    expect(
      result.find(
        (item) => item.type === "Full-time",
      )?.percentage,
    ).toBe(75);

    expect(
      result.find(
        (item) => item.type === "Internship",
      )?.percentage,
    ).toBe(25);
  });

  it("includes all categories for an empty dataset", () => {
    const result = calculateEmploymentBreakdown([]);

    expect(result).toHaveLength(
      EMPLOYMENT_TYPES.length + 1,
    );

    expect(
      result.every(
        (item) =>
          item.count === 0 &&
          item.percentage === 0,
      ),
    ).toBe(true);
  });
});

describe("Top companies", () => {
  it("ranks companies by application count", () => {
    const result = calculateTopCompanies([
      ...createApplications(2, {
        company_name: "Microsoft",
      }),
      ...createApplications(3, {
        company_name: "Google",
      }),
      createApplication({
        company_name: "Amazon",
      }),
    ]);

    expect(
      result.map((item) => item.company),
    ).toEqual([
      "Google",
      "Microsoft",
      "Amazon",
    ]);

    expect(
      result.map((item) => item.count),
    ).toEqual([3, 2, 1]);
  });

  it("groups company names case-insensitively", () => {
    const result = calculateTopCompanies([
      createApplication({
        company_name: "Google",
      }),
      createApplication({
        company_name: "google",
      }),
      createApplication({
        company_name: "GOOGLE",
      }),
    ]);

    expect(result).toEqual([
      {
        company: "Google",
        count: 3,
        percentage: 100,
      },
    ]);
  });

  it("trims whitespace from company names", () => {
    const result = calculateTopCompanies([
      createApplication({
        company_name: "  Google  ",
      }),
      createApplication({
        company_name: "Google",
      }),
    ]);

    expect(result).toEqual([
      {
        company: "Google",
        count: 2,
        percentage: 100,
      },
    ]);
  });

  it("sorts equal counts alphabetically", () => {
    const result = calculateTopCompanies(
      ["Microsoft", "Google", "Amazon"].map(
        (company_name) =>
          createApplication({ company_name }),
      ),
    );

    expect(
      result.map((item) => item.company),
    ).toEqual([
      "Amazon",
      "Google",
      "Microsoft",
    ]);
  });

  it("limits the ranking to five companies", () => {
    const result = calculateTopCompanies(
      ["A", "B", "C", "D", "E", "F", "G"].map(
        (company_name) =>
          createApplication({ company_name }),
      ),
    );

    expect(result).toHaveLength(5);

    expect(
      result.map((item) => item.company),
    ).toEqual(["A", "B", "C", "D", "E"]);
  });

  it("calculates percentages using all applications", () => {
    const result = calculateTopCompanies(
      ["A", "B", "C", "D", "E", "F"].map(
        (company_name) =>
          createApplication({ company_name }),
      ),
    );

    expect(result).toHaveLength(5);

    expect(
      result.every(
        (item) => item.percentage === 16.7,
      ),
    ).toBe(true);
  });

  it("returns an empty ranking for no applications", () => {
    expect(calculateTopCompanies([])).toEqual([]);
  });
});

describe("Complete analytics calculation", () => {
  const applications = [
    createApplication({
      company_name: "Google",
      application_date: "2026-12-08",
      status: "Interview",
    }),
    createApplication({
      company_name: "Google",
      application_date: "2026-12-14",
      status: "Offer",
    }),
    createApplication({
      company_name: "Microsoft",
      application_date: "2026-12-01",
      status: "Rejected",
      employment_type: "Internship",
    }),
    createApplication({
      company_name: "Amazon",
      application_date: "2026-10-01",
      status: "Applied",
    }),
    createApplication({
      company_name: "IBM",
      application_date: "2026-12-15",
      status: "Applied",
    }),
  ];

  it("calculates the complete seven-day dataset", () => {
    const result = calculateAnalyticsData(
      applications,
      "7d",
      NOW,
    );

    expect(result.range).toBe("7d");
    expect(result.statistics.totalApplications).toBe(2);
    expect(result.statistics.responseRate).toBe(100);
    expect(result.statistics.interviewRate).toBe(50);
    expect(result.statistics.offerRate).toBe(50);

    expect(result.statusCounts.Interview).toBe(1);
    expect(result.statusCounts.Offer).toBe(1);

    expect(result.topCompanies).toEqual([
      {
        company: "Google",
        count: 2,
        percentage: 100,
      },
    ]);
  });

  it("calculates the complete thirty-day dataset", () => {
    const result = calculateAnalyticsData(
      applications,
      "30d",
      NOW,
    );

    expect(result.statistics.totalApplications).toBe(3);
    expect(result.statistics.responseRate).toBe(100);
    expect(result.statistics.rejectionRate).toBe(33.3);
  });

  it("calculates the complete ninety-day dataset", () => {
    const result = calculateAnalyticsData(
      applications,
      "90d",
      NOW,
    );

    expect(result.statistics.totalApplications).toBe(4);
    expect(result.statistics.responseRate).toBe(75);
  });

  it("excludes future applications from all-time analytics", () => {
    const result = calculateAnalyticsData(
      applications,
      "all",
      NOW,
    );

    expect(result.statistics.totalApplications).toBe(4);

    expect(
      result.topCompanies.some(
        (item) => item.company === "IBM",
      ),
    ).toBe(false);
  });

  it("keeps totals consistent across all breakdowns", () => {
    const result = calculateAnalyticsData(
      applications,
      "all",
      NOW,
    );

    const total = result.statistics.totalApplications;

    expect(
      Object.values(result.statusCounts).reduce(
        (sum, count) => sum + count,
        0,
      ),
    ).toBe(total);

    expect(
      result.monthlyActivity.reduce(
        (sum, month) => sum + month.count,
        0,
      ),
    ).toBe(total);

    expect(
      result.employmentBreakdown.reduce(
        (sum, item) => sum + item.count,
        0,
      ),
    ).toBe(total);
  });

  it("handles a completely empty dataset", () => {
    const result = calculateAnalyticsData(
      [],
      "all",
      NOW,
    );

    expect(result.statistics.totalApplications).toBe(0);
    expect(result.statistics.responseRate).toBe(0);
    expect(result.monthlyActivity).toEqual([]);
    expect(result.topCompanies).toEqual([]);
  });

  it("handles a date range with no matching records", () => {
    const result = calculateAnalyticsData(
      [
        createApplication({
          application_date: "2025-01-01",
        }),
      ],
      "7d",
      NOW,
    );

    expect(result.statistics.totalApplications).toBe(0);
    expect(result.topCompanies).toEqual([]);

    expect(
      result.monthlyActivity.every(
        (month) => month.count === 0,
      ),
    ).toBe(true);
  });

  it("defaults to the all-time range and current date", () => {
    vi.useFakeTimers();

    try {
      vi.setSystemTime(NOW);

      const result = calculateAnalyticsData(
        applications,
      );

      expect(result.range).toBe("all");
      expect(result.dateRange.endDate).toBe("2026-12-14");
      expect(result.statistics.totalApplications).toBe(4);
    } finally {
      vi.useRealTimers();
    }
  });

  it("aggregates more than 1000 applications", () => {
    const result = calculateAnalyticsData(
      createApplications(1500),
      "all",
      NOW,
    );

    expect(result.statistics.totalApplications).toBe(1500);
    expect(result.statusCounts.Applied).toBe(1500);
    expect(result.topCompanies[0].count).toBe(1500);
    expect(result.statistics.awaitingResponse).toBe(1500);
  });

  it("does not modify the original dataset", () => {
    const original = applications.map(
      (application) => ({ ...application }),
    );

    calculateAnalyticsData(
      applications,
      "all",
      NOW,
    );

    expect(applications).toEqual(original);
  });
});
