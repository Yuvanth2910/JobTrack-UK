import "server-only";

import { Info } from "lucide-react";
import Link from "next/link";

import { isAIEnabled } from "@/lib/ai/enabled";

export function AIDisabledNotice() {
  if (isAIEnabled()) {
    return null;
  }

  return (
    <section
      aria-labelledby="ai-disabled-heading"
      className="mx-auto mb-6 max-w-7xl rounded-2xl border border-border bg-surface p-5"
    >
      <div className="flex items-start gap-3">
        <Info
          aria-hidden="true"
          className="mt-0.5 h-5 w-5 shrink-0 text-muted"
        />

        <div className="min-w-0 space-y-2">
          <h2
            id="ai-disabled-heading"
            className="font-semibold text-foreground"
          >
            AI generation is currently unavailable
          </h2>

          <p className="text-sm leading-relaxed text-muted">
            AI generation is disabled in this deployment.
            You can continue managing your applications,
            viewing analytics and using your career workspace.
          </p>

          <Link
            href="/applications"
            className="inline-flex text-sm font-medium text-primary hover:underline"
          >
            View my applications
          </Link>
        </div>
      </div>
    </section>
  );
}
