"use client";

import {
  useEffect,
  useRef,
  useState,
  type FormEvent,
} from "react";

import Link from "next/link";

import { z } from "zod";

import {
  ArrowLeft,
  ChartNoAxesCombined,
  Sparkles,
  RefreshCw,
  ShieldCheck,
  LoaderCircle,
  AlertCircle,
  RotateCcw,
  Square,
} from "lucide-react";

import {
  INSIGHTS_LIMITS,
  careerInsightsInputSchema,
  careerInsightsResultSchema,
  type CareerInsightsResult,
} from "@/lib/ai/career-insights/schema";

import type {
  CareerInsightsOverview as Overview,
} from "@/lib/ai/career-insights/context";

import {
  CareerInsightsOverview,
} from "./career-insights-overview";

import {
  CareerInsightsResults,
} from "./career-insights-results";

const countSchema = z.number().int().nonnegative();

const overviewSchema = z.object({
  asOfDate: z.iso.date(),

  summary: z.object({
    totalApplications: countSchema,
    interviews: countSchema,
    awaitingResponse: countSchema,
    offers: countSchema,
    rejected: countSchema,
    withdrawn: countSchema,
    responseRate: z.number().int().min(0).max(100),
  }).strict(),

  statusCounts: z.object({
    Applied: countSchema,
    "Under Review": countSchema,
    Interview: countSchema,
    Offer: countSchema,
    Rejected: countSchema,
    Withdrawn: countSchema,
  }).strict(),

  followUpCount: countSchema,
  followUpThresholdDays: z.number().int().positive(),
  includedApplications: countSchema.max(30),
  omittedApplications: countSchema,
}).strict();

const overviewResponseSchema = z.object({
  success: z.literal(true),
  overview: overviewSchema,
});

const generationResponseSchema = z.object({
  success: z.literal(true),
  overview: overviewSchema,
  insights: careerInsightsResultSchema,
  remaining: z.number().int().min(0).max(19),
});

const errorResponseSchema = z.object({
  success: z.literal(false),
  message: z.string().min(1).max(500),
  remaining: z.number().int().min(0).max(19).optional(),
});

interface GeneratedReport {
  id: number;
  insights: CareerInsightsResult;
  overview: Overview;
}

const secondaryButton =
  "inline-flex items-center justify-center gap-2 rounded-xl border border-control-border px-4 py-2.5 text-sm font-medium text-foreground transition hover:bg-surface-secondary disabled:opacity-50";

export function CareerInsights() {
  const [overview, setOverview] =
    useState<Overview | null>(null);

  const [overviewLoading, setOverviewLoading] =
    useState(true);

  const [overviewError, setOverviewError] =
    useState("");

  const [refreshVersion, setRefreshVersion] =
    useState(0);

  const [careerGoal, setCareerGoal] =
    useState("");

  const [consent, setConsent] =
    useState(false);

  const [generating, setGenerating] =
    useState(false);

  const [report, setReport] =
    useState<GeneratedReport | null>(null);

  const [remaining, setRemaining] =
    useState<number | null>(null);

  const [error, setError] =
    useState("");

  const [status, setStatus] =
    useState("");

  const generationRef =
    useRef<AbortController | null>(null);

  const reportIdRef = useRef(0);

  useEffect(() => {
    const controller = new AbortController();

    async function loadOverview() {
      try {
        const response = await fetch(
          "/api/ai/career-insights",
          {
            method: "GET",
            cache: "no-store",
            signal: controller.signal,
          }
        );

        const payload: unknown =
          await response.json();

        if (controller.signal.aborted) {
          return;
        }

        if (!response.ok) {
          const failure =
            errorResponseSchema.safeParse(payload);

          setOverviewError(
            failure.success
              ? failure.data.message
              : "Unable to load your application overview."
          );

          return;
        }

        const parsed =
          overviewResponseSchema.safeParse(payload);

        if (!parsed.success) {
          setOverviewError(
            "The application overview was invalid."
          );

          return;
        }

        setOverview(parsed.data.overview);
        setOverviewError("");
      } catch {
        if (!controller.signal.aborted) {
          setOverviewError(
            "Unable to load your application overview. Please try again."
          );
        }
      } finally {
        if (!controller.signal.aborted) {
          setOverviewLoading(false);
        }
      }
    }

    void loadOverview();

    return () => controller.abort();
  }, [refreshVersion]);

  useEffect(() => {
    return () => {
      generationRef.current?.abort();
      generationRef.current = null;
    };
  }, []);

  function refreshOverview() {
    if (overviewLoading || generating) {
      return;
    }

    setOverviewLoading(true);
    setOverviewError("");
    setConsent(false);

    setRefreshVersion(
      (version) => version + 1
    );
  }

  async function generateInsights(
    event: FormEvent<HTMLFormElement>
  ) {
    event.preventDefault();

    if (
      generationRef.current ||
      !consent ||
      !overview ||
      overviewLoading ||
      overviewError
    ) {
      return;
    }

    const validated =
      careerInsightsInputSchema.safeParse({
        careerGoal,
        consent,
      });

    if (!validated.success) {
      setError(
        "Please provide valid career preferences and consent."
      );

      return;
    }

    if (
      report &&
      !window.confirm(
        "Replace your existing career insights report?"
      )
    ) {
      return;
    }

    const controller = new AbortController();

    generationRef.current = controller;

    setGenerating(true);
    setError("");
    setStatus("");

    try {
      const response = await fetch(
        "/api/ai/career-insights",
        {
          method: "POST",

          headers: {
            "Content-Type": "application/json",
          },

          body: JSON.stringify(validated.data),

          cache: "no-store",

          signal: controller.signal,
        }
      );

      const payload: unknown =
        await response.json();

      if (
        generationRef.current !== controller ||
        controller.signal.aborted
      ) {
        return;
      }

      if (!response.ok) {
        const failure =
          errorResponseSchema.safeParse(payload);

        setError(
          failure.success
            ? failure.data.message
            : "Unable to generate career insights."
        );

        setRemaining(
          failure.success
            ? failure.data.remaining ?? null
            : null
        );

        return;
      }

      const parsed =
        generationResponseSchema.safeParse(payload);

      if (!parsed.success) {
        setError(
          "The AI returned an invalid career insights report."
        );

        setRemaining(null);
        return;
      }

      reportIdRef.current += 1;

      setOverview(parsed.data.overview);

      setReport({
        id: reportIdRef.current,
        insights: parsed.data.insights,
        overview: parsed.data.overview,
      });

      setRemaining(parsed.data.remaining);

      setStatus(
        "Your career insights report is ready."
      );
    } catch {
      if (
        generationRef.current === controller &&
        !controller.signal.aborted
      ) {
        setError(
          "Unable to generate career insights. Please try again."
        );

        setRemaining(null);
      }
    } finally {
      if (generationRef.current === controller) {
        generationRef.current = null;
        setGenerating(false);
      }
    }
  }

  function cancelGeneration() {
    generationRef.current?.abort();
    generationRef.current = null;

    setGenerating(false);
    setRemaining(null);

    setStatus(
      "Generation stopped. The request may still count towards your AI quota."
    );
  }

  function resetReport() {
    if (generating) {
      return;
    }

    if (
      report &&
      !window.confirm(
        "Clear your generated career insights report?"
      )
    ) {
      return;
    }

    setCareerGoal("");
    setConsent(false);
    setReport(null);
    setError("");
    setStatus("");
  }

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <Link
        href="/ai"
        className="inline-flex items-center gap-2 text-sm font-medium text-muted transition hover:text-foreground"
      >
        <ArrowLeft className="size-4" />
        Back to JobTrack AI
      </Link>

      <header className="flex flex-wrap items-start justify-between gap-4">
        <div className="flex items-start gap-4">
          <div className="flex size-12 shrink-0 items-center justify-center rounded-2xl bg-primary/10 text-primary">
            <ChartNoAxesCombined className="size-6" />
          </div>

          <div>
            <h1 className="text-2xl font-bold text-foreground sm:text-3xl">
              AI Career Insights
            </h1>

            <p className="mt-2 text-sm leading-relaxed text-muted">
              Turn your application data into practical
              career recommendations.
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={refreshOverview}
          disabled={overviewLoading || generating}
          className={secondaryButton}
        >
          <RefreshCw
            className={`size-4 ${overviewLoading ? "motion-safe:animate-spin" : ""}`}
          />
          Refresh statistics
        </button>
      </header>

      {overviewLoading && (
        <div
          role="status"
          className="flex items-center gap-3 rounded-2xl border border-border bg-surface p-5 text-sm text-muted"
        >
          <LoaderCircle className="size-5 motion-safe:animate-spin" />
          Loading your application statistics...
        </div>
      )}

      {overviewError && (
        <div
          role="alert"
          className="flex items-start gap-3 rounded-xl border border-danger/30 bg-danger/10 p-4 text-sm text-danger"
        >
          <AlertCircle className="size-5 shrink-0" />
          {overviewError}
        </div>
      )}

      {overview && (
        <CareerInsightsOverview overview={overview} />
      )}

      {overview?.summary.totalApplications === 0 && (
        <section className="rounded-2xl border border-border bg-surface p-5">
          <h2 className="font-semibold text-foreground">
            Start tracking your job search
          </h2>

          <p className="mt-2 text-sm leading-relaxed text-muted">
            You have no tracked applications yet.
            AI can suggest initial career actions, but
            meaningful application performance analysis
            requires application data.
          </p>

          <Link
            href="/applications/new"
            className="mt-4 inline-flex text-sm font-medium text-primary hover:underline"
          >
            Add your first application
          </Link>
        </section>
      )}

      <form
        onSubmit={generateInsights}
        className="space-y-5 rounded-2xl border border-border bg-surface p-5 sm:p-6"
      >
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="flex items-center gap-2 text-lg font-semibold text-foreground">
              <Sparkles className="size-5 text-primary" />
              Generate personalised insights
            </h2>

            <p className="mt-2 text-sm text-muted">
              Receive recommendations based on your
              application snapshot and career goals.
            </p>
          </div>

          {remaining !== null && (
            <span className="rounded-lg bg-surface-secondary px-3 py-2 text-xs text-muted">
              Last reported quota: {remaining}
            </span>
          )}
        </div>

        <fieldset
          disabled={generating || overviewLoading}
          className="space-y-5"
        >
          <legend className="sr-only">
            Career insights preferences
          </legend>

          <div>
            <label
              htmlFor="career-goal"
              className="text-sm font-medium text-foreground"
            >
              Career goal (optional)
            </label>

            <textarea
              id="career-goal"
              value={careerGoal}
              onChange={(event) => {
                setCareerGoal(event.target.value);
                setConsent(false);
                setError("");
                setStatus("");
              }}
              maxLength={INSIGHTS_LIMITS.maxGoalLength}
              rows={5}
              placeholder="For example: Secure a graduate software engineering role in the UK and improve my interview preparation."
              className="mt-2 w-full resize-y rounded-xl border border-control-border bg-background px-4 py-3 text-sm text-foreground outline-none placeholder:text-muted focus:border-primary focus:ring-2 focus:ring-primary/20 disabled:opacity-60"
            />

            <p className="mt-1 text-right text-xs text-muted">
              {careerGoal.length}/
              {INSIGHTS_LIMITS.maxGoalLength}
            </p>
          </div>

          <div className="rounded-xl border border-border bg-surface-secondary p-4">
            <div className="flex items-center gap-2">
              <ShieldCheck className="size-5 text-primary" />

              <h3 className="text-sm font-semibold text-foreground">
                AI processing and privacy
              </h3>
            </div>

            <p className="mt-3 text-xs leading-relaxed text-muted">
              Generating insights sends application statistics,
              up to 30 recent job titles, employment types,
              statuses, application ages and your optional
              career goal to the configured AI provider.
                  Google processes submitted information
                  under its own applicable terms.
                  Avoid sensitive or confidential data.
                  AI-generated content may be inaccurate.
              Dedicated company name, location, salary,
              notes, job URL and user ID fields are excluded.
              Free-text fields may still contain personal
              information. Do not include sensitive details.
            </p>

            <label className="mt-4 flex cursor-pointer items-start gap-3 text-sm text-foreground">
              <input
                type="checkbox"
                checked={consent}
                onChange={(event) => {
                  setConsent(event.target.checked);
                  setError("");
                }}
                className="mt-1 size-4 shrink-0 accent-primary"
              />

              <span>
                I consent to the described application data
                and career goal being processed by the AI
                provider to generate my report.
              </span>
            </label>
          </div>
        </fieldset>

        {remaining === 0 && (
          <p className="rounded-xl bg-warning/10 p-3 text-sm text-warning">
            Your last reported AI quota is exhausted.
            You can retry after the daily quota resets.
          </p>
        )}

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="submit"
            disabled={
              generating ||
              overviewLoading ||
              !overview ||
              Boolean(overviewError) ||
              !consent
            }
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-primary px-5 py-3 text-sm font-medium text-primary-foreground transition hover:bg-primary-hover disabled:opacity-50"
          >
            {generating ? (
              <LoaderCircle className="size-4 motion-safe:animate-spin" />
            ) : (
              <Sparkles className="size-4" />
            )}

            {generating
              ? "Generating insights..."
              : report
                ? "Regenerate insights"
                : "Generate career insights"}
          </button>

          {generating && (
            <button
              type="button"
              onClick={cancelGeneration}
              className={secondaryButton}
            >
              <Square className="size-4" />
              Stop
            </button>
          )}

          <button
            type="button"
            onClick={resetReport}
            disabled={generating}
            className={secondaryButton}
          >
            <RotateCcw className="size-4" />
            Reset
          </button>
        </div>

        {error && (
          <div
            role="alert"
            className="flex items-start gap-3 rounded-xl border border-danger/30 bg-danger/10 p-4 text-sm text-danger"
          >
            <AlertCircle className="size-5 shrink-0" />
            {error}
          </div>
        )}

        <p
          role="status"
          className="text-sm text-muted"
        >
          {status}
        </p>
      </form>

      {report && (
        <>
          <p className="text-xs leading-relaxed text-muted">
            The report below reflects the application snapshot
            used during generation. Refreshing statistics does
            not regenerate this report.
          </p>

          <CareerInsightsResults
            key={report.id}
            insights={report.insights}
            overview={report.overview}
          />
        </>
      )}
    </div>
  );
}
