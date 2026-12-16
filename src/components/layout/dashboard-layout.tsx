import { Suspense, type ReactNode } from "react";
import { connection } from "next/server";

import { Sidebar } from "./sidebar";
import { Topbar } from "./topbar";

import { getUserProfile } from "@/lib/profile/queries";
import { getNotifications } from "@/lib/notifications/queries";

import type { AppNotification } from "@/lib/types/notification";

type DashboardLayoutProps = {
  children: ReactNode;
  loading?: boolean;
};

async function AuthenticatedTopbar() {
  await connection();

  const profile = await getUserProfile();

  let notifications: AppNotification[] = [];
  let notificationsUnavailable = false;

  try {
    const data = await getNotifications();

    notifications = data.notifications;
  } catch (error) {
    if (
      !(error instanceof Error) ||
      error.message !==
        "Unable to load notifications. Please try again."
    ) {
      throw error;
    }

    notificationsUnavailable = true;
  }

  return (
    <Topbar
      profile={profile}
      notifications={notifications}
      notificationsUnavailable={notificationsUnavailable}
    />
  );
}

function TopbarSkeleton() {
  return (
    <header
      aria-busy="true"
      aria-label="Loading account information"
      className="flex h-[76px] items-center justify-between gap-4 border-b border-border bg-surface px-5 sm:px-8"
    >
      <div className="h-10 w-full max-w-md rounded-xl bg-surface-secondary motion-safe:animate-pulse" />

      <div className="flex shrink-0 items-center gap-3 motion-safe:animate-pulse">
        <div className="h-10 w-10 rounded-xl bg-surface-secondary" />

        <div className="h-10 w-10 rounded-xl bg-surface-secondary" />

        <div className="h-9 w-9 rounded-full bg-surface-secondary" />

        <div className="hidden space-y-2 sm:block">
          <div className="h-3 w-24 rounded-md bg-surface-secondary" />

          <div className="h-2 w-16 rounded-md bg-surface-secondary" />
        </div>
      </div>
    </header>
  );
}

export function DashboardLayout({
  children,
  loading = false,
}: DashboardLayoutProps) {
  return (
    <div className="fixed inset-0 flex overflow-hidden bg-background">
      <a href="#main-content" className="skip-link">
        Skip to main content
      </a>

      <div className="hidden h-full shrink-0 overflow-hidden lg:block">
        <Sidebar />
      </div>

      <div className="flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden">
        {loading ? (
          <TopbarSkeleton />
        ) : (
          <Suspense fallback={<TopbarSkeleton />}>
            <AuthenticatedTopbar />
          </Suspense>
        )}

        <main
          id="main-content"
          tabIndex={-1}
          className="min-h-0 min-w-0 flex-1 overflow-y-auto overflow-x-hidden px-5 py-8 sm:px-8"
        >
          {children}
        </main>
      </div>
    </div>
  );
}
