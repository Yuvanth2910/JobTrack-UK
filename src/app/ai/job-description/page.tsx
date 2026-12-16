import { AIDisabledNotice } from "@/components/ai/ai-disabled-notice";
import { Suspense } from "react";
import type { Metadata } from "next";
import { connection } from "next/server";

import {
  DashboardLayout,
} from "@/components/layout/dashboard-layout";

import {
  JobDescriptionAnalyser,
} from "@/components/ai/job-description-analyser";

import { requireAuth } from "@/lib/auth";

export const metadata: Metadata = {
  title: "Job Description Analyser | JobTrack UK",
  description:
    "Analyse job requirements, technical skills, qualifications and interview preparation topics with AI.",
};

export default function JobDescriptionPage() {
  return (
    <Suspense fallback={<JobDescriptionSkeleton />}>
      <AuthenticatedJobDescriptionPage />
    </Suspense>
  );
}

async function AuthenticatedJobDescriptionPage() {
  await connection();

  const { claims } = await requireAuth();

  return (
    <DashboardLayout>
      <AIDisabledNotice />
      <JobDescriptionAnalyser key={claims.sub} />
    </DashboardLayout>
  );
}

function JobDescriptionSkeleton() {
  return (
    <DashboardLayout loading>
      <div
        aria-busy="true"
        aria-label="Loading job description analyser"
        className="mx-auto max-w-7xl space-y-6 motion-safe:animate-pulse"
      >
        <div className="h-5 w-40 rounded-lg bg-surface-secondary" />

        <div className="h-8 w-full max-w-sm rounded-lg bg-surface-secondary" />

        <div className="h-5 w-full max-w-md rounded-lg bg-surface-secondary" />

        <div className="h-[560px] rounded-2xl border border-border bg-surface" />
      </div>
    </DashboardLayout>
  );
}
