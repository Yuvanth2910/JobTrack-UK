import { AIDisabledNotice } from "@/components/ai/ai-disabled-notice";
import { Suspense } from "react";
import { connection } from "next/server";

import { DashboardLayout } from "@/components/layout/dashboard-layout";
import { AIChat } from "@/components/ai/ai-chat";
import { requireAuth } from "@/lib/auth";

export default function AIPage() {
  return (
    <Suspense fallback={<AIPageSkeleton />}>
      <AuthenticatedAIPage />
    </Suspense>
  );
}

async function AuthenticatedAIPage() {
  await connection();
  const { claims } = await requireAuth();

  return (
    <DashboardLayout>
      <AIDisabledNotice />
      <AIChat key={claims.sub} />
    </DashboardLayout>
  );
}

function AIPageSkeleton() {
  return (
    <DashboardLayout loading>
      <div
        aria-busy="true"
        aria-label="Loading JobTrack AI"
        className="mx-auto max-w-5xl space-y-6 motion-safe:animate-pulse"
      >
        <div className="h-8 w-48 rounded-lg bg-surface-secondary" />
        <div className="h-5 w-64 rounded-lg bg-surface-secondary" />
        <div className="h-[560px] rounded-2xl border border-border bg-surface" />
      </div>
    </DashboardLayout>
  );
}
