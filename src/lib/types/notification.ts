import type { Application } from "@/lib/types/application";

export const NOTIFICATION_TYPES = [
  "follow-up",
  "interview",
  "offer",
] as const;

export type NotificationType =
  (typeof NOTIFICATION_TYPES)[number];

export type NotificationPriority =
  | "medium"
  | "high";

export type NotificationApplication = Pick<
  Application,
  | "id"
  | "company_name"
  | "job_title"
  | "application_date"
  | "status"
  | "updated_at"
>;

export interface AppNotification {
  id: string;
  applicationId: string;
  type: NotificationType;
  priority: NotificationPriority;
  title: string;
  message: string;
  companyName: string;
  jobTitle: string;
  href: string;
  timestamp: string;
}

export interface NotificationData {
  notifications: AppNotification[];
  totalCount: number;
}

