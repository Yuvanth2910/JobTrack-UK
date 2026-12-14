"use client";

import {
  useEffect,
  useId,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";

import Link from "next/link";

import {
  Bell,
  BellOff,
  CalendarDays,
  Check,
  CheckCheck,
  ChevronRight,
  Clock,
  PartyPopper,
  X,
  AlertCircle,
} from "lucide-react";

import {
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
  NotificationType,
} from "@/lib/types/notification";

interface NotificationDropdownProps {
  userId: string;
  notifications: AppNotification[];
  unavailable?: boolean;
}

const notificationStyles = {
  offer: {
    icon: PartyPopper,
    className:
      "bg-green-100 text-green-700 dark:bg-green-500/15 dark:text-green-400",
  },
  interview: {
    icon: CalendarDays,
    className:
      "bg-blue-100 text-blue-700 dark:bg-blue-500/15 dark:text-blue-400",
  },
  "follow-up": {
    icon: Clock,
    className:
      "bg-amber-100 text-amber-700 dark:bg-amber-500/15 dark:text-amber-400",
  },
} satisfies Record<
  NotificationType,
  {
    icon: typeof Bell;
    className: string;
  }
>;

const dateFormatter = new Intl.DateTimeFormat(
  "en-GB",
  {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "Europe/London",
  },
);

const calendarDateFormatter =
  new Intl.DateTimeFormat("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  });

function subscribeToHydration() {
  return () => {};
}

function formatNotificationDate(
  notification: AppNotification,
): string {
  const date = new Date(notification.timestamp);

  if (Number.isNaN(date.getTime())) {
    return "";
  }

  return notification.type === "follow-up"
    ? calendarDateFormatter.format(date)
    : dateFormatter.format(date);
}

export function NotificationDropdown(
  props: NotificationDropdownProps,
) {
  return (
    <NotificationDropdownContent
      key={props.userId}
      {...props}
    />
  );
}

function NotificationDropdownContent({
  userId,
  notifications,
  unavailable = false,
}: NotificationDropdownProps) {
  const panelId = useId();

  const containerRef =
    useRef<HTMLDivElement>(null);

  const buttonRef =
    useRef<HTMLButtonElement>(null);

  const closeButtonRef =
    useRef<HTMLButtonElement>(null);

  const mounted = useSyncExternalStore(
    subscribeToHydration,
    () => true,
    () => false,
  );

  const [isOpen, setIsOpen] =
    useState(false);

  const [readIds, setReadIds] =
    useState<string[]>(() =>
      loadReadNotifications(userId),
    );

  const [storageWarning, setStorageWarning] =
    useState(false);

  const activeReadIds = pruneReadNotifications(
    notifications,
    readIds,
  );

  const readSet = new Set(activeReadIds);

  const unreadCount = calculateUnreadCount(
    notifications,
    activeReadIds,
  );

  // Synchronise notification read states across tabs.
  useEffect(() => {
    const storageKey = getNotificationStorageKey(userId);

    function synchroniseReadStates(event: StorageEvent) {
      if (
        event.key !== storageKey &&
        event.key !== null
      ) {
        return;
      }

      if (event.storageArea !== window.localStorage) {
        return;
      }

      setReadIds(loadReadNotifications(userId));
    }

    window.addEventListener(
      "storage",
      synchroniseReadStates,
    );

    return () => {
      window.removeEventListener(
        "storage",
        synchroniseReadStates,
      );
    };
  }, [userId]);

  useEffect(() => {
    if (!isOpen) return;

    closeButtonRef.current?.focus();

    function handleKeyDown(
      event: KeyboardEvent,
    ) {
      if (event.key === "Escape") {
        setIsOpen(false);
        buttonRef.current?.focus();
      }
    }

    function handlePointerDown(
      event: PointerEvent,
    ) {
      if (
        event.target instanceof Node &&
        !containerRef.current?.contains(
          event.target,
        )
      ) {
        setIsOpen(false);
      }
    }

    document.addEventListener(
      "keydown",
      handleKeyDown,
    );

    document.addEventListener(
      "pointerdown",
      handlePointerDown,
    );

    return () => {
      document.removeEventListener(
        "keydown",
        handleKeyDown,
      );

      document.removeEventListener(
        "pointerdown",
        handlePointerDown,
      );
    };
  }, [isOpen]);

  function closePanel(
    restoreFocus = true,
  ) {
    setIsOpen(false);

    if (restoreFocus) {
      buttonRef.current?.focus();
    }
  }

  function persistReadIds(
    nextReadIds: string[],
  ) {
    setReadIds(nextReadIds);

    const saved = saveReadNotifications(
      userId,
      nextReadIds,
    );

    setStorageWarning(!saved);
  }

  function handleMarkAsRead(
    notificationId: string,
  ) {
    persistReadIds(
      markNotificationAsRead(
        activeReadIds,
        notificationId,
      ),
    );
  }

  function handleMarkAllAsRead() {
    persistReadIds(
      markAllNotificationsAsRead(
        notifications,
        activeReadIds,
      ),
    );
  }

  return (
    <div
      ref={containerRef}
      className="relative shrink-0"
      onBlur={(event) => {
        if (
          event.relatedTarget instanceof Node &&
          !event.currentTarget.contains(
            event.relatedTarget,
          )
        ) {
          setIsOpen(false);
        }
      }}
    >
      <button
        ref={buttonRef}
        type="button"
        aria-label={
          mounted &&
          !unavailable &&
          unreadCount > 0
            ? `Notifications, ${unreadCount} unread`
            : "Notifications"
        }
        aria-expanded={isOpen}
        aria-controls={
          isOpen ? panelId : undefined
        }
        onClick={() => {
          setIsOpen((previous) => !previous);
        }}
        className="relative flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-border bg-surface text-muted transition-colors hover:bg-surface-secondary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
      >
        <Bell size={18} aria-hidden="true" />

        {mounted &&
          !unavailable &&
          unreadCount > 0 && (
            <span
              aria-hidden="true"
              className="absolute -right-1.5 -top-1.5 flex h-5 min-w-5 items-center justify-center rounded-full bg-primary px-1 text-[10px] font-bold text-primary-foreground"
            >
              {unreadCount > 99
                ? "99+"
                : unreadCount}
            </span>
          )}
      </button>

      {isOpen && (
        <section
          id={panelId}
          aria-label="Notifications panel"
          className="fixed inset-x-3 top-[86px] z-50 overflow-hidden rounded-2xl border border-border bg-surface shadow-xl sm:absolute sm:inset-x-auto sm:right-0 sm:top-full sm:mt-3 sm:w-[380px]"
        >
          {/* Notification header */}
          <div className="border-b border-border px-4 py-4">
            <div className="flex items-center justify-between gap-3">
              <div className="min-w-0">
                <h2 className="text-base font-semibold text-foreground">
                  Notifications
                </h2>

                <p
                  role="status"
                  aria-live="polite"
                  className="mt-1 text-xs text-muted"
                >
                  {unavailable
                    ? "Notifications unavailable"
                    : `${unreadCount} unread`}
                </p>
              </div>

              <button
                ref={closeButtonRef}
                type="button"
                aria-label="Close notifications"
                onClick={() => closePanel()}
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-muted hover:bg-surface-secondary focus-visible:outline-2 focus-visible:outline-primary"
              >
                <X size={17} aria-hidden="true" />
              </button>
            </div>

            {!unavailable &&
              notifications.length > 0 && (
                <button
                  type="button"
                  disabled={unreadCount === 0}
                  onClick={handleMarkAllAsRead}
                  className="mt-3 inline-flex items-center gap-2 rounded-md text-xs font-semibold text-primary hover:underline focus-visible:outline-2 focus-visible:outline-primary disabled:cursor-not-allowed disabled:opacity-50 disabled:no-underline"
                >
                  <CheckCheck
                    size={15}
                    aria-hidden="true"
                  />

                  Mark all as read
                </button>
              )}
          </div>

          {storageWarning && (
            <p
              role="status"
              className="border-b border-border px-4 py-3 text-xs text-warning"
            >
              Read states could not be saved.
              Changes may be lost after refresh.
            </p>
          )}

          {/* Notification retrieval error */}
          {unavailable ? (
            <div
              role="alert"
              className="px-5 py-10 text-center"
            >
              <AlertCircle
                size={28}
                aria-hidden="true"
                className="mx-auto text-warning"
              />

              <h3 className="mt-3 text-sm font-semibold text-foreground">
                Unable to load notifications
              </h3>

              <p className="mt-2 text-xs leading-relaxed text-muted">
                Please refresh the page and try again.
              </p>
            </div>
          ) : notifications.length === 0 ? (
            /* Empty notification state */
            <div className="px-5 py-10 text-center">
              <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-surface-secondary">
                <BellOff
                  size={24}
                  aria-hidden="true"
                  className="text-muted"
                />
              </div>

              <h3 className="mt-4 text-sm font-semibold text-foreground">
                No notifications yet
              </h3>

              <p className="mt-2 text-xs leading-relaxed text-muted">
                Follow-up reminders, interview updates
                and job offers will appear here.
              </p>
            </div>
          ) : (
            /* Notification list */
            <ul
              aria-label="Application notifications"
              className="max-h-[min(420px,calc(100dvh-230px))] overflow-y-auto overscroll-contain divide-y divide-border"
            >
              {notifications.map(
                (notification) => {
                  const isRead = readSet.has(
                    notification.id,
                  );

                  const style =
                    notificationStyles[
                      notification.type
                    ];

                  const Icon = style.icon;

                  return (
                    <li
                      key={notification.id}
                      className={`flex items-start gap-3 px-4 py-4 ${
                        isRead
                          ? ""
                          : "bg-primary/5"
                      }`}
                    >
                      <div
                        className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${style.className}`}
                      >
                        <Icon
                          size={18}
                          aria-hidden="true"
                        />
                      </div>

                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2">
                          <h3 className="text-sm font-semibold text-foreground">
                            {notification.title}
                          </h3>

                          {!isRead && (
                            <span
                              aria-hidden="true"
                              className="h-2 w-2 shrink-0 rounded-full bg-primary"
                            />
                          )}

                          <span className="sr-only">
                            {isRead
                              ? "Read"
                              : "Unread"}
                          </span>
                        </div>

                        <p className="mt-1 break-words text-xs leading-relaxed text-muted">
                          {notification.message}
                        </p>

                        <p className="mt-2 text-[11px] text-muted">
                          {formatNotificationDate(
                            notification,
                          )}
                        </p>

                        <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-2">
                          <Link
                            href={notification.href}
                            aria-label={`View application for ${notification.companyName}`}
                            onClick={() => {
                              handleMarkAsRead(
                                notification.id,
                              );

                              closePanel(false);
                            }}
                            className="inline-flex items-center gap-1 rounded-sm text-xs font-semibold text-primary hover:underline focus-visible:outline-2 focus-visible:outline-primary"
                          >
                            View application

                            <ChevronRight
                              size={13}
                              aria-hidden="true"
                            />
                          </Link>

                          {!isRead && (
                            <button
                              type="button"
                              aria-label={`Mark notification for ${notification.companyName} as read`}
                              onClick={() =>
                                handleMarkAsRead(
                                  notification.id,
                                )
                              }
                              className="inline-flex items-center gap-1 rounded-sm text-xs text-muted hover:text-foreground focus-visible:outline-2 focus-visible:outline-primary"
                            >
                              <Check
                                size={13}
                                aria-hidden="true"
                              />

                              Mark as read
                            </button>
                          )}
                        </div>
                      </div>
                    </li>
                  );
                },
              )}
            </ul>
          )}

          {/* Notification footer */}
          {!unavailable && (
            <div className="border-t border-border px-4 py-3 text-center">
              <p className="text-xs text-muted">
                Notifications are based on your
                current application activity.
              </p>
            </div>
          )}
        </section>
      )}
    </div>
  );
}
