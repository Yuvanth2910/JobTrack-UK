const STORAGE_PREFIX = "jobtrack-uk:notifications:read:";

/**
 * Keep notification read states separate
 * for each authenticated user.
 */
export function getNotificationStorageKey(
  userId: string,
): string {
  return `${STORAGE_PREFIX}${userId}`;
}

/**
 * Safely retrieve notification read identifiers.
 */
export function loadReadNotifications(
  userId: string,
): string[] {
  if (typeof window === "undefined") {
    return [];
  }

  try {
    const stored = window.localStorage.getItem(
      getNotificationStorageKey(userId),
    );

    if (!stored) return [];

    const parsed: unknown = JSON.parse(stored);

    if (!Array.isArray(parsed)) {
      return [];
    }

    return Array.from(
      new Set(
        parsed.filter(
          (value): value is string =>
            typeof value === "string" &&
            value.length > 0,
        ),
      ),
    );
  } catch {
    return [];
  }
}

/**
 * Persist notification read identifiers.
 */
export function saveReadNotifications(
  userId: string,
  readIds: readonly string[],
): boolean {
  if (typeof window === "undefined") {
    return false;
  }

  try {
    window.localStorage.setItem(
      getNotificationStorageKey(userId),
      JSON.stringify(
        Array.from(new Set(readIds)),
      ),
    );

    return true;
  } catch {
    return false;
  }
}
