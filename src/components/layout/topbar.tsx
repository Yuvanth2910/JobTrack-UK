"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";

import {
  ChevronDown,
  ChevronRight,
  LogOut,
  LoaderCircle,
  UserRound,
  Settings,
} from "lucide-react";

import { ThemeToggle } from "./theme-toggle";
import { MobileNavigation } from "./mobile-navigation";
import { TopbarSearch } from "./topbar-search";
import { NotificationDropdown } from "@/components/notifications/notification-dropdown";
import { createClient } from "@/lib/supabase/client";

import type { UserProfile } from "@/lib/types/profile";
import type { AppNotification } from "@/lib/types/notification";

interface TopbarProps {
  profile: UserProfile;
  notifications: AppNotification[];
  notificationsUnavailable?: boolean;
}

export function Topbar({
  profile,
  notifications,
  notificationsUnavailable = false,
}: TopbarProps) {
  const router = useRouter();

  const accountButtonRef = useRef<HTMLButtonElement>(null);
  const logoutRef = useRef(false);

  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [isLoggingOut, setIsLoggingOut] = useState(false);
  const [error, setError] = useState("");

  const displayName = profile.fullName || "My Account";

  useEffect(() => {
    if (!isMenuOpen) return;

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape" && !logoutRef.current) {
        setIsMenuOpen(false);
        accountButtonRef.current?.focus();
      }
    }

    document.addEventListener("keydown", handleKeyDown);

    return () => {
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [isMenuOpen]);

  function closeMenu() {
    if (logoutRef.current) return;

    setIsMenuOpen(false);
    setError("");
  }

  async function handleLogout() {
    if (logoutRef.current) return;

    logoutRef.current = true;
    setIsLoggingOut(true);
    setError("");

    try {
      const supabase = createClient();

      const { error } = await supabase.auth.signOut({
        scope: "local",
      });

      if (error) {
        setError("Unable to sign out. Please try again.");
        return;
      }

      setIsMenuOpen(false);
      router.replace("/login");
      router.refresh();
    } catch {
      setError("Unable to sign out. Please try again.");
    } finally {
      logoutRef.current = false;
      setIsLoggingOut(false);
    }
  }

  return (
    <header className="flex h-[76px] items-center justify-between gap-3 border-b border-border bg-surface px-4 sm:px-8">
      {/* Mobile navigation and search */}
      <div className="flex min-w-0 flex-1 items-center gap-3">
        <MobileNavigation />

        <TopbarSearch />
      </div>

      {/* Topbar actions */}
      <div className="flex shrink-0 items-center gap-2 sm:gap-3">
        <ThemeToggle />

        <NotificationDropdown
          userId={profile.id}
          notifications={notifications}
          unavailable={notificationsUnavailable}
        />

        {/* Account section */}
        <div className="relative border-l border-border pl-2 sm:pl-4">
          <button
            ref={accountButtonRef}
            type="button"
            aria-label={`Account options for ${displayName}`}
            aria-expanded={isMenuOpen}
            aria-controls={isMenuOpen ? "account-dropdown" : undefined}
            disabled={isLoggingOut}
            onClick={() => {
              setError("");
              setIsMenuOpen((previous) => !previous);
            }}
            className="flex h-10 items-center gap-2 rounded-lg text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
          >
            <div
              aria-hidden="true"
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-blue-100 text-sm font-bold text-blue-700 dark:bg-blue-500/20 dark:text-blue-300"
            >
              {profile.initials}
            </div>

            <div className="hidden min-w-0 sm:block">
              <p
                title={displayName}
                className="max-w-40 truncate text-sm font-semibold text-foreground"
              >
                {displayName}
              </p>

              <p className="text-xs text-muted">Job seeker</p>
            </div>

            <ChevronDown
              size={16}
              className={`hidden shrink-0 text-muted transition-transform sm:block ${
                isMenuOpen ? "rotate-180" : ""
              }`}
            />
          </button>

          {/* Account dropdown */}
          {isMenuOpen && (
            <>
              <button
                type="button"
                tabIndex={-1}
                aria-label="Close account dropdown"
                onClick={closeMenu}
                className="fixed inset-0 z-40 cursor-default"
              />

              <div
                id="account-dropdown"
                className="absolute right-0 top-full z-50 mt-3 w-64 max-w-[calc(100vw-2.5rem)] rounded-xl border border-border bg-surface p-2 shadow-lg"
              >
                {/* User information */}
                <div className="border-b border-border px-3 py-3">
                  <p className="break-words text-sm font-semibold text-foreground">
                    {displayName}
                  </p>

                  <p className="mt-1 break-all text-xs text-muted">
                    {profile.email || "Manage your account"}
                  </p>
                </div>

                {/* Account navigation */}
                <div className="space-y-1 border-b border-border py-2">
                  <Link
                    href="/settings#profile"
                    onClick={(event) => {
                      if (logoutRef.current) {
                        event.preventDefault();
                        return;
                      }

                      closeMenu();
                    }}
                    className="flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium text-foreground transition-colors hover:bg-surface-secondary"
                  >
                    <UserRound size={17} className="text-muted" />

                    <span className="flex-1">My profile</span>

                    <ChevronRight size={15} className="text-muted" />
                  </Link>

                  <Link
                    href="/settings"
                    onClick={(event) => {
                      if (logoutRef.current) {
                        event.preventDefault();
                        return;
                      }

                      closeMenu();
                    }}
                    className="flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium text-foreground transition-colors hover:bg-surface-secondary"
                  >
                    <Settings size={17} className="text-muted" />

                    <span className="flex-1">Account settings</span>

                    <ChevronRight size={15} className="text-muted" />
                  </Link>
                </div>

                {/* Logout */}
                <button
                  type="button"
                  onClick={handleLogout}
                  disabled={isLoggingOut}
                  className="mt-2 flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium text-red-600 transition-colors hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-60 dark:text-red-400 dark:hover:bg-red-500/10"
                >
                  {isLoggingOut ? (
                    <LoaderCircle size={17} className="animate-spin" />
                  ) : (
                    <LogOut size={17} />
                  )}

                  {isLoggingOut ? "Signing out..." : "Log out"}
                </button>

                {error && (
                  <p
                    role="alert"
                    className="px-3 py-2 text-xs text-red-600 dark:text-red-400"
                  >
                    {error}
                  </p>
                )}
              </div>
            </>
          )}
        </div>
      </div>
    </header>
  );
}
