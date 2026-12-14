import Link from "next/link";

import {
  Home,
  ArrowLeft,
  SearchX,
} from "lucide-react";

export default function NotFound() {
  return (
    <main className="flex min-h-dvh items-center justify-center bg-background px-5 py-12">
      <section
        aria-labelledby="not-found-heading"
        className="w-full max-w-lg rounded-2xl border border-border bg-surface p-8 text-center shadow-sm sm:p-12"
      >
        <div
          aria-hidden="true"
          className="mx-auto mb-6 flex h-20 w-20 items-center justify-center rounded-2xl bg-surface-secondary text-muted"
        >
          <SearchX size={36} />
        </div>

        <p className="text-5xl font-bold tracking-tight text-primary">
          404
        </p>

        <h1
          id="not-found-heading"
          className="mt-4 text-2xl font-bold tracking-tight text-foreground"
        >
          Page not found
        </h1>

        <p className="mt-4 text-sm leading-6 text-muted">
          The page you are looking for does not exist
          or may have been moved.
        </p>

        <div className="mt-8 flex flex-col justify-center gap-3 sm:flex-row">
          <Link
            href="/"
            className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-primary px-5 py-3 text-sm font-semibold text-primary-foreground transition-colors hover:bg-primary-hover"
          >
            <Home size={17} aria-hidden="true" />
            Go to dashboard
          </Link>

          <Link
            href="/applications"
            className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-control-border px-5 py-3 text-sm font-semibold text-foreground transition-colors hover:bg-surface-secondary"
          >
            <ArrowLeft size={17} aria-hidden="true" />
            Applications
          </Link>
        </div>

        <p className="mt-8 text-xs text-muted">
          JobTrack UK
        </p>
      </section>
    </main>
  );
}
