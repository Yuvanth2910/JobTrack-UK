import { Suspense, type ReactNode } from "react";
import { connection } from "next/server";
import { requireAuth } from "@/lib/auth";

export default function ApplicationsLayout({
  children,
}: {
  children: ReactNode;
}) {
  return (
    <Suspense
      fallback={
        <div className="p-8 text-sm text-muted">Loading applications...</div>
      }
    >
      <ProtectedApplications>{children}</ProtectedApplications>
    </Suspense>
  );
}

async function ProtectedApplications({ children }: { children: ReactNode }) {
  await connection();

  await requireAuth();

  return <>{children}</>;
}
