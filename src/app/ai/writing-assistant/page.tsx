import { AIDisabledNotice } from "@/components/ai/ai-disabled-notice";
import { Suspense } from "react";
import type { Metadata } from "next";
import { connection } from "next/server";

import { DashboardLayout } from "@/components/layout/dashboard-layout";
import { WritingAssistant } from "@/components/ai/writing-assistant";
import { requireAuth } from "@/lib/auth";

export const metadata: Metadata = {
  title: "Writing Assistant | JobTrack UK",
  description:
    "Create personalised cover letters, recruiter emails, follow-up messages and professional summaries with AI.",
};

function WritingAssistantSkeleton() {
  return (
    <DashboardLayout>
      <div
        aria-busy="true"
        aria-label="Loading writing assistant"
        className="mx-auto max-w-6xl space-y-6 motion-safe:animate-pulse"
      >
        <div className="h-5 w-40 rounded bg-surface-secondary" />

        <div className="h-8 w-full max-w-sm rounded bg-surface-secondary" />

        <div className="h-5 w-full max-w-md rounded bg-surface-secondary" />

        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 6 }, (_, index) => (
            <div
              key={index}
              className="h-28 rounded-xl border border-border bg-surface"
            />
          ))}
        </div>

        <div className="h-[480px] rounded-2xl border border-border bg-surface" />
      </div>
    </DashboardLayout>
  );
}

async function AuthenticatedWritingAssistant() {
  await connection();

  const { userId } = await requireAuth();

  return (
    <DashboardLayout>
      <AIDisabledNotice />
      <WritingAssistant key={userId} />
    </DashboardLayout>
  );
}

export default function WritingAssistantPage() {
  return (
    <Suspense fallback={<WritingAssistantSkeleton />}>
      <AuthenticatedWritingAssistant />
    </Suspense>
  );
}
