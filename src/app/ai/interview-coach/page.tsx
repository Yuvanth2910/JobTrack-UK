import { AIDisabledNotice } from "@/components/ai/ai-disabled-notice";
import { Suspense } from "react";
import type { Metadata } from "next";
import { connection } from "next/server";

import {
  DashboardLayout,
} from "@/components/layout/dashboard-layout";

import {
  InterviewCoach,
} from "@/components/ai/interview-coach";

import { requireAuth } from "@/lib/auth";

export const metadata: Metadata = {
  title: "Interview Coach | JobTrack UK",
  description:
    "Practise personalised interview questions, receive AI feedback and improve your interview preparation.",
};

export default function InterviewCoachPage() {
  return (
    <Suspense fallback={<InterviewCoachSkeleton />}>
      <AuthenticatedInterviewCoachPage />
    </Suspense>
  );
}

async function AuthenticatedInterviewCoachPage() {
  await connection();

  const { claims } = await requireAuth();

  return (
    <DashboardLayout>
      <AIDisabledNotice />
      <InterviewCoach key={claims.sub} />
    </DashboardLayout>
  );
}

function InterviewCoachSkeleton() {
  return (
    <DashboardLayout loading>
      <div
        aria-busy="true"
        aria-label="Loading interview coach"
        className="mx-auto max-w-5xl space-y-6 motion-safe:animate-pulse"
      >
        <div className="h-5 w-40 rounded-lg bg-surface-secondary" />

        <div className="h-8 w-full max-w-sm rounded-lg bg-surface-secondary" />

        <div className="h-5 w-full max-w-md rounded-lg bg-surface-secondary" />

        <div className="h-[560px] rounded-2xl border border-border bg-surface" />
      </div>
    </DashboardLayout>
  );
}
