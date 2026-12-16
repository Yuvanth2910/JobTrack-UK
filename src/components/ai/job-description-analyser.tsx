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
  FileSearch,
  Sparkles,
  LoaderCircle,
  RotateCcw,
  ShieldCheck,
  AlertCircle,
  Square,
} from "lucide-react";

import {
  JOB_DESCRIPTION_LIMITS,
  jobDescriptionInputSchema,
  jobDescriptionAnalysisSchema,
  type JobDescriptionAnalysis,
} from "@/lib/ai/job-description/schema";

import {
  JobDescriptionResults,
} from "./job-description-results";

const responseSchema = z.object({
  success: z.literal(true),
  analysis: jobDescriptionAnalysisSchema,
  remaining: z.number().int().min(0).max(19),
});

const errorSchema = z.object({
  success: z.literal(false),
  message: z.string().min(1).max(500),
  remaining: z.number().int().min(0).max(19).optional(),
});

const controlClass =
  "w-full rounded-xl border border-border bg-background px-4 py-3 text-sm text-foreground placeholder:text-muted disabled:opacity-60";

export function JobDescriptionAnalyser() {
  const [jobTitle, setJobTitle] = useState("");
  const [company, setCompany] = useState("");
  const [description, setDescription] = useState("");
  const [consent, setConsent] = useState(false);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [status, setStatus] = useState("");

  const [remaining, setRemaining] =
    useState<number | null>(null);

  const [analysis, setAnalysis] =
    useState<JobDescriptionAnalysis | null>(null);

  const requestRef =
    useRef<AbortController | null>(null);

  useEffect(() => {
    return () => {
      requestRef.current?.abort();
      requestRef.current = null;
    };
  }, []);

  const validDescription =
    description.trim().length >=
      JOB_DESCRIPTION_LIMITS.minDescriptionLength &&
    description.length <=
      JOB_DESCRIPTION_LIMITS.maxDescriptionLength;

  async function handleSubmit(
    event: FormEvent<HTMLFormElement>
  ) {
    event.preventDefault();

    if (requestRef.current) return;

    const validated = jobDescriptionInputSchema.safeParse({
      jobTitle,
      company,
      description,
      consent,
    });

    if (!validated.success) {
      setError(
        "Enter a valid job description and enable AI processing consent."
      );
      return;
    }

    const controller = new AbortController();

    requestRef.current = controller;

    setLoading(true);
    setError("");
    setStatus("Analysing job description...");
    setAnalysis(null);

    try {
      const response = await fetch(
        "/api/ai/job-description",
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          cache: "no-store",
          body: JSON.stringify(validated.data),
          signal: controller.signal,
        }
      );

      const data: unknown = await response.json();

      if (
        controller.signal.aborted ||
        requestRef.current !== controller
      ) {
        return;
      }

      if (!response.ok) {
        const failure = errorSchema.safeParse(data);

        if (failure.success) {
          if (failure.data.remaining !== undefined) {
            setRemaining(failure.data.remaining);
          }

          setError(failure.data.message);
        } else {
          setError(
            "Unable to analyse the job description. Please try again."
          );
        }

        setStatus("");
        return;
      }

      const result = responseSchema.safeParse(data);

      if (!result.success) {
        setError(
          "The AI returned an invalid analysis. Please try again."
        );
        setStatus("");
        return;
      }

      setAnalysis(result.data.analysis);
      setRemaining(result.data.remaining);
      setStatus("Job description analysis completed.");

    } catch {
      if (
        !controller.signal.aborted &&
        requestRef.current === controller
      ) {
        setError(
          "Unable to analyse the job description. Please try again."
        );
        setStatus("");
      }
    } finally {
      if (requestRef.current === controller) {
        requestRef.current = null;
        setLoading(false);
      }
    }
  }

  function cancelAnalysis() {
    requestRef.current?.abort();
    requestRef.current = null;

    setLoading(false);
    setError("");
    setRemaining(null);
    setStatus(
      "Analysis cancelled. The request may still count towards your daily AI limit."
    );
  }

  function resetForm() {
    if (requestRef.current) return;

    setJobTitle("");
    setCompany("");
    setDescription("");
    setConsent(false);
    setAnalysis(null);
    setError("");
    setStatus("");
  }

  return (
    <div className="mx-auto max-w-7xl space-y-6">
      <Link
        href="/ai"
        className="inline-flex items-center gap-2 text-sm font-medium text-muted hover:text-primary"
      >
        <ArrowLeft size={17} aria-hidden="true" />
        Back to JobTrack AI
      </Link>

      <header className="flex flex-wrap items-start justify-between gap-4">
        <div className="flex items-start gap-4">
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-surface-secondary text-primary">
            <FileSearch size={25} aria-hidden="true" />
          </div>

          <div>
            <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">
              Job Description Analyser
            </h1>

            <p className="mt-2 text-sm leading-6 text-muted">
              Understand job requirements, identify essential
              skills and prepare for your next interview.
            </p>
          </div>
        </div>

        {remaining !== null && (
          <p className="rounded-xl border border-border bg-surface px-4 py-2 text-sm text-muted">
            Remaining AI requests:{" "}
            <strong className="text-foreground">
              {remaining}
            </strong>
          </p>
        )}
      </header>

      <form
        onSubmit={handleSubmit}
        aria-busy={loading}
        className="space-y-6 rounded-2xl border border-border bg-surface p-5 shadow-sm sm:p-6"
      >
        <div className="grid gap-5 sm:grid-cols-2">
          <div>
            <label
              htmlFor="jd-title"
              className="mb-2 block text-sm font-semibold"
            >
              Job title (optional)
            </label>

            <input
              id="jd-title"
              value={jobTitle}
              onChange={(event) => {
                setJobTitle(event.target.value);
                setAnalysis(null);
                setStatus("");
              }}
              maxLength={JOB_DESCRIPTION_LIMITS.maxTitleLength}
              disabled={loading}
              placeholder="Graduate Software Engineer"
              className={controlClass}
            />
          </div>

          <div>
            <label
              htmlFor="jd-company"
              className="mb-2 block text-sm font-semibold"
            >
              Company (optional)
            </label>

            <input
              id="jd-company"
              value={company}
              onChange={(event) => {
                setCompany(event.target.value);
                setAnalysis(null);
                setStatus("");
              }}
              maxLength={JOB_DESCRIPTION_LIMITS.maxCompanyLength}
              disabled={loading}
              placeholder="Company name"
              className={controlClass}
            />
          </div>
        </div>

        <div>
          <label
            htmlFor="jd-description"
            className="mb-2 block text-sm font-semibold"
          >
            Job description
          </label>

          <textarea
            id="jd-description"
            value={description}
            onChange={(event) => {
              setDescription(event.target.value);
              setAnalysis(null);
              setStatus("");
            }}
            rows={10}
            required
            minLength={JOB_DESCRIPTION_LIMITS.minDescriptionLength}
            maxLength={JOB_DESCRIPTION_LIMITS.maxDescriptionLength}
            disabled={loading}
            aria-describedby="jd-description-help"
            placeholder="Paste the complete job description here..."
            className={controlClass + " resize-y leading-6"}
          />

          <div
            id="jd-description-help"
            className="mt-2 flex flex-wrap justify-between gap-2 text-xs text-muted"
          >
            <span>Minimum 100 characters</span>

            <span>
              {description.length.toLocaleString()} / 10,000 characters
            </span>
          </div>
        </div>

        <div className="rounded-xl border border-border bg-surface-secondary p-4">
          <div className="flex items-start gap-3">
            <ShieldCheck
              size={20}
              className="shrink-0 text-primary"
              aria-hidden="true"
            />

            <div>
              <h2 className="text-sm font-semibold">
                Privacy and AI processing
              </h2>

              <p className="mt-2 text-sm leading-6 text-muted">
                Your supplied job title, company and description
                will be sent to Google Gemini. Avoid including
                confidential or personal information.
                JobTrack does not automatically save this analysis.
              </p>

              <label className="mt-4 flex items-start gap-3 text-sm leading-6">
                <input
                  type="checkbox"
                  checked={consent}
                  onChange={(event) =>
                    setConsent(event.target.checked)
                  }
                  disabled={loading}
                  required
                  className="mt-1 h-4 w-4 shrink-0 accent-primary"
                />

                <span>
                  I consent to sending this information to
                  Google Gemini for AI analysis.
                  Google processes submitted information
                  under its own applicable terms.
                  Avoid sensitive or confidential data.
                  AI-generated content may be inaccurate.
                </span>
              </label>
            </div>
          </div>
        </div>

        {error && (
          <div
            role="alert"
            className="flex items-start gap-3 rounded-xl border border-danger/30 bg-danger/5 p-4 text-sm text-danger"
          >
            <AlertCircle
              size={19}
              className="shrink-0"
              aria-hidden="true"
            />

            <span>{error}</span>
          </div>
        )}

        <div className="flex flex-wrap gap-3">
          <button
            type="submit"
            disabled={
              loading ||
              !consent ||
              !validDescription
            }
            className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-primary px-5 py-3 text-sm font-semibold text-primary-foreground transition-colors hover:bg-primary-hover disabled:opacity-50"
          >
            {loading ? (
              <LoaderCircle
                size={18}
                className="motion-safe:animate-spin"
                aria-hidden="true"
              />
            ) : (
              <Sparkles size={18} aria-hidden="true" />
            )}

            {loading
              ? "Analysing..."
              : "Analyse job description"}
          </button>

          {loading ? (
            <button
              type="button"
              onClick={cancelAnalysis}
              className="inline-flex items-center gap-2 rounded-xl border border-border px-4 py-3 text-sm font-semibold hover:bg-surface-secondary"
            >
              <Square size={16} aria-hidden="true" />
              Cancel
            </button>
          ) : (
            <button
              type="button"
              onClick={resetForm}
              className="inline-flex items-center gap-2 rounded-xl border border-border px-4 py-3 text-sm font-semibold hover:bg-surface-secondary"
            >
              <RotateCcw size={17} aria-hidden="true" />
              Reset
            </button>
          )}
        </div>

        <p
          role="status"
          aria-live="polite"
          className="text-sm text-muted"
        >
          {status}
        </p>
      </form>

      {analysis && (
        <JobDescriptionResults analysis={analysis} />
      )}
    </div>
  );
}
