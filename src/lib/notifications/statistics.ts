import { getLondonDate } from "@/lib/analytics/statistics";

import type {
  AppNotification,
  NotificationApplication,
  NotificationData,
  NotificationType,
} from "@/lib/types/notification";

export const FOLLOW_UP_DAYS = 7;

const MILLISECONDS_PER_DAY = 86400000;

const PRIORITY_ORDER: Record<
  NotificationType,
  number
> = {
  offer: 0,
  interview: 1,
  "follow-up": 2,
};

/**
 * Calculate elapsed UK calendar days.
 */
export function calculateDaysSinceApplication(
  applicationDate: string,
  now: Date = new Date(),
): number {
  const today = getLondonDate(now);

  const start = Date.parse(
    `${applicationDate}T00:00:00.000Z`,
  );

  const end = Date.parse(
    `${today}T00:00:00.000Z`,
  );

  if (
    !Number.isFinite(start) ||
    !Number.isFinite(end)
  ) {
    return 0;
  }

  return Math.max(
    0,
    Math.floor(
      (end - start) / MILLISECONDS_PER_DAY,
    ),
  );
}

/**
 * Generate a notification from an application's
 * current status and application date.
 */
export function createApplicationNotification(
  application: NotificationApplication,
  now: Date = new Date(),
): AppNotification | null {
  const {
    id,
    company_name,
    job_title,
    application_date,
    status,
    updated_at,
  } = application;

  const today = getLondonDate(now);

  if (application_date > today) {
    return null;
  }

  const common = {
    applicationId: id,
    companyName: company_name,
    jobTitle: job_title,
    href: `/applications/${id}`,
  };

  if (status === "Offer") {
    return {
      ...common,
      id: `${id}:offer:${updated_at}`,
      type: "offer",
      priority: "high",
      title: "Job offer",
      message:
        `Your ${job_title} application at ` +
        `${company_name} is currently at the offer stage.`,
      timestamp: updated_at,
    };
  }

  if (status === "Interview") {
    return {
      ...common,
      id: `${id}:interview:${updated_at}`,
      type: "interview",
      priority: "high",
      title: "Interview stage",
      message:
        `Your ${job_title} application at ` +
        `${company_name} is currently at the interview stage.`,
      timestamp: updated_at,
    };
  }

  if (
    status !== "Applied" &&
    status !== "Under Review"
  ) {
    return null;
  }

  const days = calculateDaysSinceApplication(
    application_date,
    now,
  );

  if (days < FOLLOW_UP_DAYS) {
    return null;
  }

  const reminderDate = new Date(
    `${application_date}T00:00:00.000Z`,
  );

  reminderDate.setUTCDate(
    reminderDate.getUTCDate() + FOLLOW_UP_DAYS,
  );

  return {
    ...common,
    id: `${id}:follow-up:${application_date}`,
    type: "follow-up",
    priority: "medium",
    title: "Follow-up reminder",
    message:
      `Your application to ${company_name} ` +
      `has been awaiting a response for ${days} days. ` +
      "Consider following up with the employer.",
    timestamp: reminderDate.toISOString(),
  };
}

/**
 * Sort notifications by type priority,
 * then by most recent timestamp.
 */
export function sortNotifications(
  notifications: AppNotification[],
): AppNotification[] {
  return [...notifications].sort(
    (first, second) =>
      PRIORITY_ORDER[first.type] -
        PRIORITY_ORDER[second.type] ||
      Date.parse(second.timestamp) -
        Date.parse(first.timestamp) ||
      first.id.localeCompare(second.id),
  );
}

/**
 * Generate notifications for all eligible applications.
 */
export function generateNotifications(
  applications: NotificationApplication[],
  now: Date = new Date(),
): NotificationData {
  const notifications: AppNotification[] = [];

  for (const application of applications) {
    const notification =
      createApplicationNotification(
        application,
        now,
      );

    if (notification) {
      notifications.push(notification);
    }
  }

  const sorted = sortNotifications(notifications);

  return {
    notifications: sorted,
    totalCount: sorted.length,
  };
}

/**
 * Count notifications that have not been read.
 */
export function calculateUnreadCount(
  notifications: AppNotification[],
  readIds: readonly string[],
): number {
  const readSet = new Set(readIds);

  return notifications.filter(
    (notification) =>
      !readSet.has(notification.id),
  ).length;
}

/**
 * Mark one notification as read.
 */
export function markNotificationAsRead(
  readIds: readonly string[],
  notificationId: string,
): string[] {
  return Array.from(
    new Set([...readIds, notificationId]),
  );
}

/**
 * Mark all current notifications as read.
 */
export function markAllNotificationsAsRead(
  notifications: AppNotification[],
  readIds: readonly string[],
): string[] {
  return Array.from(
    new Set([
      ...readIds,
      ...notifications.map(
        (notification) => notification.id,
      ),
    ]),
  );
}

/**
 * Remove read identifiers that no longer
 * correspond to current notifications.
 */
export function pruneReadNotifications(
  notifications: AppNotification[],
  readIds: readonly string[],
): string[] {
  const activeIds = new Set(
    notifications.map(
      (notification) => notification.id,
    ),
  );

  return Array.from(
    new Set(
      readIds.filter(
        (id) => activeIds.has(id),
      ),
    ),
  );
}
