import { AIDisabledNotice } from "@/components/ai/ai-disabled-notice";
import { Suspense } from "react";
import type { Metadata } from "next";
import { connection } from "next/server";

import { DashboardLayout } from "@/components/layout/dashboard-layout";
import { CareerInsights } from "@/components/ai/career-insights";
import { requireAuth } from "@/lib/auth";

export const metadata: Metadata = {
  title: "AI Career Insights | JobTrack UK",
  description:
    "Analyse your job application statistics and receive personalised AI career recommendations and actionable job-search guidance.",
};

function CareerInsightsSkeleton() {
  return (
    <DashboardLayout>
      <div
        aria-busy="true"
        aria-label="Loading career insights"
        className="mx-auto max-w-6xl space-y-6 motion-safe:animate-pulse"
      >
        <div className="h-5 w-40 rounded bg-surface-secondary" />

        <div className="h-8 w-full max-w-sm rounded bg-surface-secondary" />

        <div className="h-5 w-full max-w-md rounded bg-surface-secondary" />

        <div className="grid grid-cols-2 gap-4 xl:grid-cols-4">
          {Array.from({ length: 4 }, (_, index) => (
            <div
              key={index}
              className="h-32 rounded-2xl border border-border bg-surface"
            />
          ))}
        </div>

        <div className="grid gap-6 lg:grid-cols-2">
          <div className="h-80 rounded-2xl border border-border bg-surface" />

          <div className="h-80 rounded-2xl border border-border bg-surface" />
        </div>

        <div className="h-96 rounded-2xl border border-border bg-surface" />
      </div>
    </DashboardLayout>
  );
}

async function AuthenticatedCareerInsights() {
  await connection();

  const { userId } = await requireAuth();

  return (
    <DashboardLayout>
      <AIDisabledNotice />
      <CareerInsights key={userId} />
    </DashboardLayout>
  );
}

export default function CareerInsightsPage() {
  return (
    <Suspense fallback={<CareerInsightsSkeleton />}>
      <AuthenticatedCareerInsights />
    </Suspense>
  );
}
