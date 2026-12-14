"use client";

import Link from "next/link";

import {
  AlertTriangle,
  RefreshCw,
  Home,
} from "lucide-react";

interface ErrorPageProps {
  error: Error & { digest?: string };
  reset: () => void;
  retry?: () => void;
}

export default function ErrorPage({
  reset,
  retry,
}: ErrorPageProps) {
  return (
    <main className="flex min-h-dvh items-center justify-center bg-background px-5 py-12">
      <section
        aria-labelledby="error-heading"
        className="w-full max-w-lg rounded-2xl border border-border bg-surface p-8 text-center shadow-sm sm:p-12"
      >
        <div
          aria-hidden="true"
          className="mx-auto mb-6 flex h-20 w-20 items-center justify-center rounded-2xl bg-danger/10 text-danger"
        >
          <AlertTriangle size={36} />
        </div>

        <h1
          id="error-heading"
          className="text-2xl font-bold tracking-tight text-foreground"
        >
          Something went wrong
        </h1>

        <p
          role="alert"
          className="mt-4 text-sm leading-6 text-muted"
        >
          JobTrack UK encountered an unexpected error.
          Please try again or return to your dashboard.
        </p>

        <div className="mt-8 flex flex-col justify-center gap-3 sm:flex-row">
          <button
            type="button"
            onClick={retry ?? reset}
            className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-primary px-5 py-3 text-sm font-semibold text-primary-foreground transition-colors hover:bg-primary-hover"
          >
            <RefreshCw size={17} aria-hidden="true" />
            Try again
          </button>

          <Link
            href="/"
            className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-control-border px-5 py-3 text-sm font-semibold text-foreground transition-colors hover:bg-surface-secondary"
          >
            <Home size={17} aria-hidden="true" />
            Dashboard
          </Link>
        </div>

        <p className="mt-8 text-xs text-muted">
          JobTrack UK
        </p>
      </section>
    </main>
  );
}
