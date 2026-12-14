import {
  describe,
  it,
  expect,
  vi,
  afterEach,
} from "vitest";

import {
  FOLLOW_UP_DAYS,
  calculateDaysSinceApplication,
  createApplicationNotification,
  sortNotifications,
  generateNotifications,
  calculateUnreadCount,
  markNotificationAsRead,
  markAllNotificationsAsRead,
  pruneReadNotifications,
} from "@/lib/notifications/statistics";

import {
  getNotificationStorageKey,
  loadReadNotifications,
  saveReadNotifications,
} from "@/lib/notifications/storage";

import type {
  AppNotification,
  NotificationApplication,
} from "@/lib/types/notification";

const NOW = new Date("2026-12-14T12:00:00Z");

function application(
  overrides: Partial<NotificationApplication> = {},
): NotificationApplication {
  return {
    id: "application-1",
    company_name: "Example Company",
    job_title: "Software Engineer",
    application_date: "2026-12-07",
    status: "Applied",
    updated_at: "2026-12-14T10:00:00Z",
    ...overrides,
  };
}

function notification(
  overrides: Partial<NotificationApplication> = {},
): AppNotification {
  const result = createApplicationNotification(
    application(overrides),
    NOW,
  );

  if (!result) {
    throw new Error("Expected a notification.");
  }

  return result;
}

describe("Notification date calculations", () => {
  it("uses a seven-day follow-up threshold", () => {
    expect(FOLLOW_UP_DAYS).toBe(7);
  });

  it("returns zero for today's application", () => {
    expect(
      calculateDaysSinceApplication(
        "2026-12-14",
        NOW,
      ),
    ).toBe(0);
  });

  it("calculates elapsed calendar days", () => {
    expect(
      calculateDaysSinceApplication(
        "2026-12-07",
        NOW,
      ),
    ).toBe(7);
  });

  it("returns zero for future dates", () => {
    expect(
      calculateDaysSinceApplication(
        "2026-12-20",
        NOW,
      ),
    ).toBe(0);
  });

  it("handles invalid dates safely", () => {
    expect(
      calculateDaysSinceApplication(
        "invalid-date",
        NOW,
      ),
    ).toBe(0);
  });

  it("handles month boundaries", () => {
    expect(
      calculateDaysSinceApplication(
        "2026-11-30",
        NOW,
      ),
    ).toBe(14);
  });

  it("handles year boundaries", () => {
    expect(
      calculateDaysSinceApplication(
        "2025-12-31",
        new Date("2026-01-02T12:00:00Z"),
      ),
    ).toBe(2);
  });

  it("handles leap years", () => {
    expect(
      calculateDaysSinceApplication(
        "2024-02-28",
        new Date("2024-03-01T12:00:00Z"),
      ),
    ).toBe(2);
  });

  it("handles the UK spring clock change", () => {
    expect(
      calculateDaysSinceApplication(
        "2026-03-28",
        new Date("2026-03-30T12:00:00Z"),
      ),
    ).toBe(2);
  });

  it("handles the UK autumn clock change", () => {
    expect(
      calculateDaysSinceApplication(
        "2026-10-24",
        new Date("2026-10-26T12:00:00Z"),
      ),
    ).toBe(2);
  });

  it("uses the London calendar date during BST", () => {
    expect(
      calculateDaysSinceApplication(
        "2026-07-01",
        new Date("2026-07-07T23:30:00Z"),
      ),
    ).toBe(7);
  });
});

describe("Application notification generation", () => {
  it("creates a follow-up reminder at exactly seven days", () => {
    const result = notification();

    expect(result.type).toBe("follow-up");
    expect(result.priority).toBe("medium");
    expect(result.title).toBe("Follow-up reminder");
  });

  it("does not create a reminder after six days", () => {
    expect(
      createApplicationNotification(
        application({
          application_date: "2026-12-08",
        }),
        NOW,
      ),
    ).toBeNull();
  });

  it("does not create a reminder for a new application", () => {
    expect(
      createApplicationNotification(
        application({
          application_date: "2026-12-14",
        }),
        NOW,
      ),
    ).toBeNull();
  });

  it("creates reminders for Under Review applications", () => {
    expect(
      notification({
        status: "Under Review",
      }).type,
    ).toBe("follow-up");
  });

  it("excludes recent Under Review applications", () => {
    expect(
      createApplicationNotification(
        application({
          status: "Under Review",
          application_date: "2026-12-13",
        }),
        NOW,
      ),
    ).toBeNull();
  });

  it("creates interview notifications", () => {
    const result = notification({
      status: "Interview",
    });

    expect(result.type).toBe("interview");
    expect(result.priority).toBe("high");
    expect(result.title).toBe("Interview stage");
  });

  it("creates offer notifications", () => {
    const result = notification({
      status: "Offer",
    });

    expect(result.type).toBe("offer");
    expect(result.priority).toBe("high");
    expect(result.title).toBe("Job offer");
  });

  it("creates interview notifications without a seven-day wait", () => {
    expect(
      notification({
        status: "Interview",
        application_date: "2026-12-14",
      }).type,
    ).toBe("interview");
  });

  it("creates offer notifications without a seven-day wait", () => {
    expect(
      notification({
        status: "Offer",
        application_date: "2026-12-14",
      }).type,
    ).toBe("offer");
  });

  it.each(["Rejected", "Withdrawn"] as const)(
    "excludes %s applications",
    (status) => {
      expect(
        createApplicationNotification(
          application({ status }),
          NOW,
        ),
      ).toBeNull();
    },
  );

  it.each([
    "Applied",
    "Under Review",
    "Interview",
    "Offer",
  ] as const)(
    "excludes future-dated %s applications",
    (status) => {
      expect(
        createApplicationNotification(
          application({
            status,
            application_date: "2026-12-15",
          }),
          NOW,
        ),
      ).toBeNull();
    },
  );

  it("includes the correct application link", () => {
    const result = notification();

    expect(result.applicationId)
      .toBe("application-1");

    expect(result.href)
      .toBe("/applications/application-1");
  });

  it("includes the company and job title", () => {
    const result = notification({
      status: "Interview",
    });

    expect(result.companyName)
      .toBe("Example Company");

    expect(result.jobTitle)
      .toBe("Software Engineer");

    expect(result.message)
      .toContain("Example Company");

    expect(result.message)
      .toContain("Software Engineer");
  });

  it("includes elapsed days in reminder messages", () => {
    expect(
      notification({
        application_date: "2026-12-01",
      }).message,
    ).toContain("13 days");
  });

  it("uses the follow-up eligibility date as its timestamp", () => {
    expect(
      notification({
        application_date: "2026-12-01",
      }).timestamp,
    ).toBe("2026-12-08T00:00:00.000Z");
  });

  it("uses updated_at for interview timestamps", () => {
    expect(
      notification({
        status: "Interview",
      }).timestamp,
    ).toBe("2026-12-14T10:00:00Z");
  });

  it("uses updated_at for offer timestamps", () => {
    expect(
      notification({
        status: "Offer",
      }).timestamp,
    ).toBe("2026-12-14T10:00:00Z");
  });

  it("generates stable follow-up identifiers", () => {
    const first = notification();

    const second = notification({
      updated_at: "2026-12-14T11:00:00Z",
    });

    expect(first.id).toBe(second.id);
  });

  it("changes identifiers when notification type changes", () => {
    expect(
      notification({ status: "Interview" }).id,
    ).not.toBe(
      notification({ status: "Offer" }).id,
    );
  });

  it("changes interview identifiers after an update", () => {
    const first = notification({
      status: "Interview",
    });

    const second = notification({
      status: "Interview",
      updated_at: "2026-12-14T11:00:00Z",
    });

    expect(first.id).not.toBe(second.id);
  });
});

describe("Notification sorting", () => {
  it("prioritises offers, interviews and follow-ups", () => {
    const result = sortNotifications([
      notification(),
      notification({ status: "Interview" }),
      notification({ status: "Offer" }),
    ]);

    expect(
      result.map((item) => item.type),
    ).toEqual([
      "offer",
      "interview",
      "follow-up",
    ]);
  });

  it("sorts equal-priority notifications newest first", () => {
    const older = notification({
      id: "older",
      status: "Offer",
      updated_at: "2026-12-13T10:00:00Z",
    });

    const newer = notification({
      id: "newer",
      status: "Offer",
      updated_at: "2026-12-14T10:00:00Z",
    });

    expect(
      sortNotifications([older, newer])
        .map((item) => item.applicationId),
    ).toEqual(["newer", "older"]);
  });

  it("uses identifiers as deterministic tie-breakers", () => {
    const first = notification({
      id: "a",
      status: "Offer",
    });

    const second = notification({
      id: "b",
      status: "Offer",
    });

    expect(
      sortNotifications([second, first])
        .map((item) => item.applicationId),
    ).toEqual(["a", "b"]);
  });

  it("does not mutate the input array", () => {
    const input = [
      notification(),
      notification({ status: "Offer" }),
    ];

    const original = [...input];

    sortNotifications(input);

    expect(input).toEqual(original);
  });

  it("handles an empty notification list", () => {
    expect(sortNotifications([])).toEqual([]);
  });
});

describe("Notification aggregation", () => {
  it("returns an empty result for no applications", () => {
    expect(
      generateNotifications([], NOW),
    ).toEqual({
      notifications: [],
      totalCount: 0,
    });
  });

  it("generates notifications only for eligible applications", () => {
    const result = generateNotifications([
      application({ id: "1" }),
      application({
        id: "2",
        status: "Interview",
      }),
      application({
        id: "3",
        status: "Offer",
      }),
      application({
        id: "4",
        status: "Rejected",
      }),
      application({
        id: "5",
        status: "Withdrawn",
      }),
      application({
        id: "6",
        application_date: "2026-12-14",
      }),
    ], NOW);

    expect(result.totalCount).toBe(3);

    expect(
      result.notifications.map(
        (item) => item.type,
      ),
    ).toEqual([
      "offer",
      "interview",
      "follow-up",
    ]);
  });

  it("returns zero when all applications are ineligible", () => {
    const result = generateNotifications([
      application({ status: "Rejected" }),
      application({ status: "Withdrawn" }),
    ], NOW);

    expect(result.totalCount).toBe(0);
    expect(result.notifications).toEqual([]);
  });

  it("supports large application collections", () => {
    const applications = Array.from(
      { length: 1500 },
      (_, index) =>
        application({
          id: `application-${index}`,
        }),
    );

    const result = generateNotifications(
      applications,
      NOW,
    );

    expect(result.totalCount).toBe(1500);

    expect(
      new Set(
        result.notifications.map(
          (item) => item.id,
        ),
      ).size,
    ).toBe(1500);
  });

  it("does not mutate application records", () => {
    const input = [
      application(),
      application({ status: "Offer" }),
    ];

    const original = structuredClone(input);

    generateNotifications(input, NOW);

    expect(input).toEqual(original);
  });
});

describe("Notification unread counts", () => {
  const notifications = [
    notification({ id: "1" }),
    notification({ id: "2" }),
    notification({ id: "3" }),
  ];

  it("counts all notifications as unread initially", () => {
    expect(
      calculateUnreadCount(notifications, []),
    ).toBe(3);
  });

  it("excludes read notifications", () => {
    expect(
      calculateUnreadCount(
        notifications,
        [notifications[0].id],
      ),
    ).toBe(2);
  });

  it("returns zero when all notifications are read", () => {
    expect(
      calculateUnreadCount(
        notifications,
        notifications.map((item) => item.id),
      ),
    ).toBe(0);
  });

  it("ignores duplicate read identifiers", () => {
    expect(
      calculateUnreadCount(
        notifications,
        [
          notifications[0].id,
          notifications[0].id,
        ],
      ),
    ).toBe(2);
  });

  it("ignores unknown read identifiers", () => {
    expect(
      calculateUnreadCount(
        notifications,
        ["unknown"],
      ),
    ).toBe(3);
  });

  it("handles an empty notification collection", () => {
    expect(
      calculateUnreadCount([], ["unknown"]),
    ).toBe(0);
  });
});

describe("Notification read-state operations", () => {
  const notifications = [
    notification({ id: "1" }),
    notification({ id: "2" }),
  ];

  it("marks one notification as read", () => {
    expect(
      markNotificationAsRead([], "first"),
    ).toEqual(["first"]);
  });

  it("preserves existing read identifiers", () => {
    expect(
      markNotificationAsRead(
        ["first"],
        "second",
      ),
    ).toEqual(["first", "second"]);
  });

  it("does not duplicate read identifiers", () => {
    expect(
      markNotificationAsRead(
        ["first"],
        "first",
      ),
    ).toEqual(["first"]);
  });

  it("does not mutate existing read identifiers", () => {
    const original = ["first"];

    markNotificationAsRead(
      original,
      "second",
    );

    expect(original).toEqual(["first"]);
  });

  it("marks every notification as read", () => {
    expect(
      markAllNotificationsAsRead(
        notifications,
        [],
      ),
    ).toEqual(
      notifications.map((item) => item.id),
    );
  });

  it("preserves existing read states when marking all", () => {
    expect(
      markAllNotificationsAsRead(
        notifications,
        ["existing"],
      ),
    ).toEqual([
      "existing",
      ...notifications.map(
        (item) => item.id,
      ),
    ]);
  });

  it("deduplicates identifiers when marking all", () => {
    expect(
      markAllNotificationsAsRead(
        notifications,
        [notifications[0].id],
      ),
    ).toEqual(
      notifications.map((item) => item.id),
    );
  });

  it("handles marking an empty collection", () => {
    expect(
      markAllNotificationsAsRead([], []),
    ).toEqual([]);
  });

  it("prunes obsolete read identifiers", () => {
    expect(
      pruneReadNotifications(
        notifications,
        [
          notifications[0].id,
          "obsolete",
        ],
      ),
    ).toEqual([notifications[0].id]);
  });

  it("deduplicates active read identifiers", () => {
    expect(
      pruneReadNotifications(
        notifications,
        [
          notifications[0].id,
          notifications[0].id,
        ],
      ),
    ).toEqual([notifications[0].id]);
  });

  it("removes all read identifiers when no notifications remain", () => {
    expect(
      pruneReadNotifications(
        [],
        ["old-1", "old-2"],
      ),
    ).toEqual([]);
  });

  it("does not mutate read identifiers during pruning", () => {
    const original = [
      notifications[0].id,
      "obsolete",
    ];

    pruneReadNotifications(
      notifications,
      original,
    );

    expect(original).toEqual([
      notifications[0].id,
      "obsolete",
    ]);
  });
});

describe("Notification browser storage", () => {
  function mockStorage() {
    const values = new Map<string, string>();

    const storage = {
      getItem: vi.fn(
        (key: string) =>
          values.get(key) ?? null,
      ),

      setItem: vi.fn(
        (key: string, value: string) => {
          values.set(key, value);
        },
      ),
    };

    vi.stubGlobal("window", {
      localStorage: storage,
    });

    return storage;
  }

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("generates user-specific storage keys", () => {
    expect(
      getNotificationStorageKey("user-a"),
    ).toBe(
      "jobtrack-uk:notifications:read:user-a",
    );
  });

  it("isolates storage keys between users", () => {
    expect(
      getNotificationStorageKey("user-a"),
    ).not.toBe(
      getNotificationStorageKey("user-b"),
    );
  });

  it("returns an empty list during server rendering", () => {
    vi.stubGlobal("window", undefined);

    expect(
      loadReadNotifications("user-a"),
    ).toEqual([]);
  });

  it("does not write storage during server rendering", () => {
    vi.stubGlobal("window", undefined);

    expect(
      saveReadNotifications("user-a", ["one"]),
    ).toBe(false);
  });

  it("returns an empty list when no storage exists", () => {
    mockStorage();

    expect(
      loadReadNotifications("user-a"),
    ).toEqual([]);
  });

  it("saves and retrieves read identifiers", () => {
    mockStorage();

    expect(
      saveReadNotifications(
        "user-a",
        ["one", "two"],
      ),
    ).toBe(true);

    expect(
      loadReadNotifications("user-a"),
    ).toEqual(["one", "two"]);
  });

  it("keeps read states separate between accounts", () => {
    mockStorage();

    saveReadNotifications("user-a", ["one"]);
    saveReadNotifications("user-b", ["two"]);

    expect(
      loadReadNotifications("user-a"),
    ).toEqual(["one"]);

    expect(
      loadReadNotifications("user-b"),
    ).toEqual(["two"]);
  });

  it("deduplicates identifiers before saving", () => {
    mockStorage();

    saveReadNotifications(
      "user-a",
      ["one", "one", "two"],
    );

    expect(
      loadReadNotifications("user-a"),
    ).toEqual(["one", "two"]);
  });

  it("deduplicates stored identifiers when loading", () => {
    const storage = mockStorage();

    storage.getItem.mockReturnValue(
      '["one","one","two"]',
    );

    expect(
      loadReadNotifications("user-a"),
    ).toEqual(["one", "two"]);
  });

  it("handles malformed JSON safely", () => {
    const storage = mockStorage();

    storage.getItem.mockReturnValue(
      "{invalid-json",
    );

    expect(
      loadReadNotifications("user-a"),
    ).toEqual([]);
  });

  it.each([
    "null",
    "{}",
    "123",
    "true",
    '"text"',
  ])(
    "rejects non-array storage values: %s",
    (value) => {
      const storage = mockStorage();

      storage.getItem.mockReturnValue(value);

      expect(
        loadReadNotifications("user-a"),
      ).toEqual([]);
    },
  );

  it("filters invalid identifiers", () => {
    const storage = mockStorage();

    storage.getItem.mockReturnValue(
      JSON.stringify([
        "valid",
        "",
        null,
        123,
        true,
        {},
        [],
      ]),
    );

    expect(
      loadReadNotifications("user-a"),
    ).toEqual(["valid"]);
  });

  it("handles storage read failures", () => {
    const storage = mockStorage();

    storage.getItem.mockImplementation(() => {
      throw new Error("Storage unavailable");
    });

    expect(
      loadReadNotifications("user-a"),
    ).toEqual([]);
  });

  it("handles storage write failures", () => {
    const storage = mockStorage();

    storage.setItem.mockImplementation(() => {
      throw new Error("Storage quota exceeded");
    });

    expect(
      saveReadNotifications("user-a", ["one"]),
    ).toBe(false);
  });

  it("handles an empty read-state collection", () => {
    mockStorage();

    saveReadNotifications("user-a", ["one"]);

    expect(
      saveReadNotifications("user-a", []),
    ).toBe(true);

    expect(
      loadReadNotifications("user-a"),
    ).toEqual([]);
  });
});
