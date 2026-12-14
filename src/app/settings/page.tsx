import { Suspense } from "react";
import { connection } from "next/server";

import { Settings, UserRound, ShieldCheck, Palette } from "lucide-react";

import { DashboardLayout } from "@/components/layout/dashboard-layout";
import { ProfileForm } from "@/components/settings/profile-form";
import { PasswordForm } from "@/components/settings/password-form";
import { AppearanceForm } from "@/components/settings/appearance-form";

import { getUserProfile } from "@/lib/profile/queries";

export default function SettingsPage() {
  return (
    <Suspense
      fallback={
        <DashboardLayout loading>
          <div className="p-5 text-sm text-muted">Loading settings...</div>
        </DashboardLayout>
      }
    >
      <SettingsContent />
    </Suspense>
  );
}

async function SettingsContent() {
  await connection();

  const profile = await getUserProfile();

  return (
    <DashboardLayout>
      <div className="mx-auto max-w-5xl space-y-8">
        {/* Page heading */}
        <div>
          <div className="flex items-center gap-2 text-primary">
            <Settings size={18} />

            <span className="text-sm font-medium">Account preferences</span>
          </div>

          <h1 className="mt-2 text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
            Settings
          </h1>

          <p className="mt-2 text-sm text-muted">
            Manage your profile, security and appearance preferences.
          </p>
        </div>

        {/* Personal information */}
        <section
          id="profile"
          className="scroll-mt-6 rounded-2xl border border-border bg-surface p-5 shadow-sm sm:p-6"
        >
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-50 text-primary dark:bg-blue-500/10">
              <UserRound size={20} />
            </div>

            <div>
              <h2 className="font-semibold text-foreground">
                Personal information
              </h2>

              <p className="mt-1 text-xs text-muted">
                Manage your personal account details.
              </p>
            </div>
          </div>

          {/* Profile avatar */}
          <div className="mt-6 flex items-center gap-4">
            <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-full bg-blue-100 text-xl font-bold text-blue-700 dark:bg-blue-500/20 dark:text-blue-300">
              {profile.initials}
            </div>

            <div className="min-w-0">
              <p className="break-words font-semibold text-foreground">
                {profile.fullName || "My Account"}
              </p>

              <p className="mt-1 break-all text-sm text-muted">
                {profile.email || "Email unavailable"}
              </p>
            </div>
          </div>

          <ProfileForm key={profile.id} profile={profile} />
        </section>

        {/* Account security */}
        <section
          id="security"
          className="scroll-mt-6 rounded-2xl border border-border bg-surface p-5 shadow-sm sm:p-6"
        >
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-50 text-primary dark:bg-blue-500/10">
              <ShieldCheck size={20} />
            </div>

            <div>
              <h2 className="font-semibold text-foreground">
                Account security
              </h2>

              <p className="mt-1 text-xs text-muted">
                Manage your password and account security.
              </p>
            </div>
          </div>

          <PasswordForm key={profile.id} />
        </section>

        {/* Appearance preferences */}
        <section
          id="appearance"
          className="scroll-mt-6 rounded-2xl border border-border bg-surface p-5 shadow-sm sm:p-6"
        >
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-50 text-primary dark:bg-blue-500/10">
              <Palette size={20} />
            </div>

            <div>
              <h2 className="font-semibold text-foreground">Appearance</h2>

              <p className="mt-1 text-xs text-muted">
                Personalise your JobTrack UK experience.
              </p>
            </div>
          </div>

          <AppearanceForm />
        </section>
      </div>
    </DashboardLayout>
  );
}
