import {
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vitest";

vi.mock("server-only", () => ({}));

import {
  APPLICATION_CONTEXT_LIMITS,
  getApplicationContext,
} from "@/lib/ai/application-context";

import type {
  createClient,
} from "@/lib/supabase/server";

const userId =
  "123e4567-e89b-42d3-a456-426614174000";

const now = new Date("2026-12-15T10:00:00Z");

const application = {
  company_name: "Example Technology",
  job_title: "Software Engineer",
  location: "London",
  employment_type: null,
  application_date: "2026-12-01",
  status: "Applied",
};

const counts: Record<string, number> = {
  Applied: 1,
  "Under Review": 0,
  Interview: 0,
  Offer: 0,
  Rejected: 0,
  Withdrawn: 0,
};

const mocks = {
  from: vi.fn(),
  select: vi.fn(),
  eq: vi.fn(),
  in: vi.fn(),
  lte: vi.fn(),
  order: vi.fn(),
  limit: vi.fn(),
};

const client = {
  from: mocks.from,
} as unknown as Awaited<
  ReturnType<typeof createClient>
>;

function countResult(count: number | null) {
  return {
    data: null,
    count,
    error: null,
  };
}

beforeEach(() => {
  vi.resetAllMocks();

  const query = {
    select: mocks.select,
    eq: mocks.eq,
    in: mocks.in,
    lte: mocks.lte,
    order: mocks.order,
    limit: mocks.limit,
  };

  mocks.from.mockReturnValue(query);
  mocks.select.mockReturnValue(query);

  mocks.eq.mockImplementation(
    (column: string, value: string) => {
      if (column === "status") {
        return Promise.resolve(
          countResult(counts[value] ?? 0)
        );
      }

      return query;
    }
  );

  mocks.in.mockReturnValue(query);
  mocks.lte.mockResolvedValue(countResult(1));
  mocks.order.mockReturnValue(query);

  mocks.limit.mockResolvedValue({
    data: [application],
    error: null,
  });
});

describe("Application context configuration", () => {
  it("limits detailed applications to 30", () => {
    expect(
      APPLICATION_CONTEXT_LIMITS.maxApplications
    ).toBe(30);
  });

  it("uses the existing seven-day follow-up threshold", () => {
    expect(
      APPLICATION_CONTEXT_LIMITS.followUpDays
    ).toBe(7);
  });
});

describe("Application context security", () => {
  it("rejects invalid user IDs", async () => {
    const result = await getApplicationContext(
      client,
      "invalid-user",
      now
    );

    expect(result.success).toBe(false);
    expect(mocks.from).not.toHaveBeenCalled();
  });

  it("queries only the applications table", async () => {
    await getApplicationContext(client, userId, now);

    expect(mocks.from).toHaveBeenCalledTimes(8);

    for (const call of mocks.from.mock.calls) {
      expect(call).toEqual(["applications"]);
    }
  });

  it("filters every query by the verified user ID", async () => {
    await getApplicationContext(client, userId, now);

    const ownerFilters = mocks.eq.mock.calls.filter(
      ([column]) => column === "user_id"
    );

    expect(ownerFilters).toHaveLength(8);

    for (const filter of ownerFilters) {
      expect(filter).toEqual(["user_id", userId]);
    }
  });

  it("does not request sensitive application fields", async () => {
    await getApplicationContext(client, userId, now);

    const selections = mocks.select.mock.calls.map(
      ([columns]) => columns
    );

    expect(selections).toContain(
      "company_name, job_title, location, employment_type, application_date, status"
    );

    for (const selection of selections) {
      expect(selection).not.toContain("*");
      expect(selection).not.toContain("notes");
      expect(selection).not.toContain("salary");
      expect(selection).not.toContain("job_url");
      expect(selection).not.toContain("user_id");
    }
  });

  it("removes unexpected private fields from returned data", async () => {
    mocks.limit.mockResolvedValue({
      data: [{
        ...application,
        id: "private-application-id",
        user_id: userId,
        notes: "private-notes",
        salary: "private-salary",
        job_url: "https://private.example",
      }],
      error: null,
    });

    const result = await getApplicationContext(
      client,
      userId,
      now
    );

    expect(result.success).toBe(true);

    const serialized = JSON.stringify(result);

    expect(serialized).not.toContain(userId);
    expect(serialized).not.toContain("private-notes");
    expect(serialized).not.toContain("private-salary");
    expect(serialized).not.toContain("private-application-id");
    expect(serialized).not.toContain("private.example");
  });

  it("hides internal database error details", async () => {
    mocks.limit.mockResolvedValue({
      data: null,
      error: { message: "private-database-secret" },
    });

    const result = await getApplicationContext(
      client,
      userId,
      now
    );

    expect(result.success).toBe(false);

    expect(JSON.stringify(result))
      .not.toContain("private-database-secret");
  });

  it("handles unexpected database exceptions", async () => {
    mocks.from.mockImplementation(() => {
      throw new Error("private-credential");
    });

    const result = await getApplicationContext(
      client,
      userId,
      now
    );

    expect(result.success).toBe(false);

    expect(JSON.stringify(result))
      .not.toContain("private-credential");
  });
});

describe("Application context statistics", () => {
  it("returns application summary statistics", async () => {
    const result = await getApplicationContext(
      client,
      userId,
      now
    );

    expect(result.success).toBe(true);

    if (!result.success) return;

    expect(result.context.summary).toMatchObject({
      totalApplications: 1,
      awaitingResponse: 1,
      interviews: 0,
      offers: 0,
      rejected: 0,
      withdrawn: 0,
      responseRate: 0,
    });

    expect(result.context.statusCounts.Applied).toBe(1);
    expect(result.context.followUpCount).toBe(1);
    expect(result.context.includedApplications).toBe(1);
    expect(result.context.omittedApplications).toBe(0);
  });

  it("handles an account without applications", async () => {
    mocks.eq.mockImplementation((column: string) => {
      if (column === "status") {
        return Promise.resolve(countResult(0));
      }

      return {
        eq: mocks.eq,
        in: mocks.in,
        order: mocks.order,
      };
    });

    mocks.lte.mockResolvedValue(countResult(0));

    mocks.limit.mockResolvedValue({
      data: [],
      error: null,
    });

    const result = await getApplicationContext(
      client,
      userId,
      now
    );

    expect(result.success).toBe(true);

    if (!result.success) return;

    expect(result.context.summary.totalApplications).toBe(0);
    expect(result.context.applications).toEqual([]);
    expect(result.context.followUpCount).toBe(0);
  });

  it("counts applications beyond the detail limit", async () => {
    mocks.eq.mockImplementation(
      (column: string, value: string) => {
        if (column === "status") {
          return Promise.resolve(
            countResult(value === "Applied" ? 45 : 0)
          );
        }

        return {
          eq: mocks.eq,
          in: mocks.in,
          order: mocks.order,
        };
      }
    );

    mocks.limit.mockResolvedValue({
      data: Array.from(
        { length: 30 },
        () => ({ ...application })
      ),
      error: null,
    });

    mocks.lte.mockResolvedValue(countResult(45));

    const result = await getApplicationContext(
      client,
      userId,
      now
    );

    expect(result.success).toBe(true);

    if (!result.success) return;

    expect(result.context.summary.totalApplications).toBe(45);
    expect(result.context.includedApplications).toBe(30);
    expect(result.context.omittedApplications).toBe(15);
    expect(result.context.followUpCount).toBe(45);
  });

  it("requests no more than 30 detailed applications", async () => {
    await getApplicationContext(client, userId, now);

    expect(mocks.limit).toHaveBeenCalledWith(30);
  });

  it("uses deterministic newest-first ordering", async () => {
    await getApplicationContext(client, userId, now);

    expect(mocks.order).toHaveBeenNthCalledWith(
      1,
      "application_date",
      { ascending: false }
    );

    expect(mocks.order).toHaveBeenNthCalledWith(
      2,
      "created_at",
      { ascending: false }
    );

    expect(mocks.order).toHaveBeenNthCalledWith(
      3,
      "id",
      { ascending: false }
    );
  });
});

describe("Application follow-up recommendations", () => {
  it("calculates elapsed application days", async () => {
    const result = await getApplicationContext(
      client,
      userId,
      now
    );

    expect(result.success).toBe(true);

    if (!result.success) return;

    expect(
      result.context.applications[0].daysSinceApplication
    ).toBe(14);

    expect(
      result.context.applications[0].followUpRecommended
    ).toBe(true);
  });

  it("uses the correct follow-up cutoff date", async () => {
    await getApplicationContext(client, userId, now);

    expect(mocks.in).toHaveBeenCalledWith(
      "status",
      ["Applied", "Under Review"]
    );

    expect(mocks.lte).toHaveBeenCalledWith(
      "application_date",
      "2026-12-08"
    );
  });

  it.each([
    ["2026-12-08", true],
    ["2026-12-09", false],
    ["2026-12-15", false],
    ["2026-12-20", false],
  ])(
    "evaluates follow-up eligibility for %s",
    async (applicationDate, expected) => {
      mocks.limit.mockResolvedValue({
        data: [{
          ...application,
          application_date: applicationDate,
        }],
        error: null,
      });

      mocks.lte.mockResolvedValue(
        countResult(expected ? 1 : 0)
      );

      const result = await getApplicationContext(
        client,
        userId,
        now
      );

      expect(result.success).toBe(true);

      if (!result.success) return;

      expect(
        result.context.applications[0].followUpRecommended
      ).toBe(expected);
    }
  );

  it("uses the UK calendar date during British Summer Time", async () => {
    const summerDate =
      new Date("2026-07-01T23:30:00Z");

    const result = await getApplicationContext(
      client,
      userId,
      summerDate
    );

    expect(result.success).toBe(true);

    if (!result.success) return;

    expect(result.context.asOfDate).toBe("2026-07-02");

    expect(mocks.lte).toHaveBeenCalledWith(
      "application_date",
      "2026-06-25"
    );
  });
});

describe("Application context response validation", () => {
  it.each([
    { company_name: "" },
    { job_title: "" },
    { company_name: "a".repeat(151) },
    { status: "Invalid status" },
    { application_date: "invalid-date" },
    { employment_type: "Invalid type" },
  ])(
    "rejects malformed application records: %j",
    async (invalidFields) => {
      mocks.limit.mockResolvedValue({
        data: [{
          ...application,
          ...invalidFields,
        }],
        error: null,
      });

      const result = await getApplicationContext(
        client,
        userId,
        now
      );

      expect(result.success).toBe(false);
    }
  );

  it.each([null, -1, 1.5])(
    "rejects invalid follow-up counts: %s",
    async (count) => {
      mocks.lte.mockResolvedValue(countResult(count));

      const result = await getApplicationContext(
        client,
        userId,
        now
      );

      expect(result.success).toBe(false);
    }
  );

  it("rejects inconsistent follow-up totals", async () => {
    mocks.lte.mockResolvedValue(countResult(2));

    const result = await getApplicationContext(
      client,
      userId,
      now
    );

    expect(result.success).toBe(false);
  });

  it("rejects inconsistent application totals", async () => {
    mocks.limit.mockResolvedValue({
      data: [application, application],
      error: null,
    });

    const result = await getApplicationContext(
      client,
      userId,
      now
    );

    expect(result.success).toBe(false);
  });

  it("rejects responses exceeding the detail limit", async () => {
    mocks.limit.mockResolvedValue({
      data: Array.from(
        { length: 31 },
        () => ({ ...application })
      ),
      error: null,
    });

    const result = await getApplicationContext(
      client,
      userId,
      now
    );

    expect(result.success).toBe(false);
  });
});
