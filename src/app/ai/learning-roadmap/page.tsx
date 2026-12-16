import { AIDisabledNotice } from "@/components/ai/ai-disabled-notice";
import { Suspense } from "react";
import type { Metadata } from "next";
import { connection } from "next/server";

import { DashboardLayout } from "@/components/layout/dashboard-layout";
import { LearningRoadmap } from "@/components/ai/learning-roadmap";
import { requireAuth } from "@/lib/auth";

export const metadata: Metadata = {
  title: "AI Learning Roadmap | JobTrack UK",
  description:
    "Create personalised career learning roadmaps, identify skill gaps and track your learning progress with AI.",
};

function LearningRoadmapSkeleton() {
  return (
    <DashboardLayout>
      <div
        aria-busy="true"
        aria-label="Loading learning roadmap"
        className="mx-auto max-w-6xl space-y-6 motion-safe:animate-pulse"
      >
        <div className="h-5 w-40 rounded bg-surface-secondary" />

        <div className="h-8 w-full max-w-sm rounded bg-surface-secondary" />

        <div className="h-5 w-full max-w-md rounded bg-surface-secondary" />

        <div className="h-[560px] rounded-2xl border border-border bg-surface" />
      </div>
    </DashboardLayout>
  );
}

async function AuthenticatedLearningRoadmap() {
  await connection();

  const { userId } = await requireAuth();

  return (
    <DashboardLayout>
      <AIDisabledNotice />
      <LearningRoadmap key={userId} />
    </DashboardLayout>
  );
}

export default function LearningRoadmapPage() {
  return (
    <Suspense fallback={<LearningRoadmapSkeleton />}>
      <AuthenticatedLearningRoadmap />
    </Suspense>
  );
}
