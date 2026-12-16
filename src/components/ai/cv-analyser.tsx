"use client";

import {
  useEffect,
  useRef,
  useState,
  type FormEvent,
  type ChangeEvent,
} from "react";

import Link from "next/link";
import { z } from "zod";

import {
  ArrowLeft,
  FileCheck,
  Upload,
  Sparkles,
  LoaderCircle,
  ShieldCheck,
  AlertCircle,
  RotateCcw,
  Square,
} from "lucide-react";

import {
  CV_ANALYSIS_LIMITS,
  cvAnalysisInputSchema,
  cvAnalysisSchema,
  type CVAnalysis,
} from "@/lib/ai/cv-analysis/schema";

import {
  extractPDFText,
} from "@/lib/ai/cv-analysis/pdf-extractor";

import {
  CVAnalysisResults,
} from "./cv-analysis-results";

const successSchema = z.object({
  success: z.literal(true),
  analysis: cvAnalysisSchema,
  remaining: z.number().int().min(0).max(19),
});

const errorSchema = z.object({
  success: z.literal(false),
  message: z.string().min(1).max(500),
  remaining: z.number().int().min(0).max(19).optional(),
});

const controlClass =
  "w-full rounded-xl border border-border bg-background px-4 py-3 text-sm text-foreground placeholder:text-muted disabled:opacity-60";

export function CVAnalyser() {
  const [cvText, setCVText] = useState("");
  const [jobTitle, setJobTitle] = useState("");
  const [jobDescription, setJobDescription] =
    useState("");

  const [consent, setConsent] = useState(false);
  const [extracting, setExtracting] = useState(false);
  const [loading, setLoading] = useState(false);

  const [fileName, setFileName] = useState("");
  const [pageCount, setPageCount] =
    useState<number | null>(null);

  const [error, setError] = useState("");
  const [status, setStatus] = useState("");

  const [remaining, setRemaining] =
    useState<number | null>(null);

  const [analysis, setAnalysis] =
    useState<CVAnalysis | null>(null);

  const requestRef =
    useRef<AbortController | null>(null);

  const extractionRef =
    useRef<AbortController | null>(null);
  const mountedRef = useRef(true);

  const fileInputRef =
    useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    mountedRef.current = true;

    return () => {
      mountedRef.current = false;

      extractionRef.current?.abort();
      extractionRef.current = null;

      requestRef.current?.abort();
      requestRef.current = null;
    };
  }, []);

  const busy = extracting || loading;

  const validCV =
    cvText.trim().length >=
      CV_ANALYSIS_LIMITS.minCVLength &&
    cvText.length <=
      CV_ANALYSIS_LIMITS.maxCVLength;

  const validJobDescription =
    !jobDescription.trim() ||
    (
      jobDescription.trim().length >=
        CV_ANALYSIS_LIMITS.minJobDescriptionLength &&
      jobDescription.length <=
        CV_ANALYSIS_LIMITS.maxJobDescriptionLength
    );

  function clearReport() {
    setAnalysis(null);
    setError("");
    setStatus("");
    setConsent(false);
  }

  async function handleFileChange(
    event: ChangeEvent<HTMLInputElement>
  ) {
    const file = event.target.files?.[0];

    event.target.value = "";

    if (
      !file ||
      extractionRef.current ||
      requestRef.current
    ) {
      return;
    }

    const controller = new AbortController();

    extractionRef.current = controller;

    setExtracting(true);
    setError("");
    setStatus("");
    setConsent(false);
    setAnalysis(null);

    try {
      const result = await extractPDFText(
        file,
        controller.signal
      );

      if (
        !mountedRef.current ||
        extractionRef.current !== controller
      ) {
        return;
      }

      if (!result.success) {
        setError(result.message);
        return;
      }

      setCVText(result.text);
      setFileName(result.fileName);
      setPageCount(result.pageCount);

      setStatus(
        "PDF text extracted. Review the text and remove unnecessary personal information before continuing."
      );
    } catch {
      if (
        mountedRef.current &&
        extractionRef.current === controller
      ) {
        setError(
          "Unable to read the selected PDF."
        );
      }
    } finally {
      if (extractionRef.current === controller) {
        extractionRef.current = null;

        if (mountedRef.current) {
          setExtracting(false);
        }
      }
    }
  }

  async function handleSubmit(
    event: FormEvent<HTMLFormElement>
  ) {
    event.preventDefault();

    if (
      requestRef.current ||
      extractionRef.current
    ) {
      return;
    }

    const validated =
      cvAnalysisInputSchema.safeParse({
        cvText,
        jobTitle,
        jobDescription,
        consent,
      });

    if (!validated.success) {
      setError(
        "Provide valid CV text, an optional valid job description and processing consent."
      );
      return;
    }

    const controller = new AbortController();

    requestRef.current = controller;

    setLoading(true);
    setError("");
    setStatus("");
    setAnalysis(null);

    try {
      const response = await fetch(
        "/api/ai/cv-analysis",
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
        controller.signal.aborted ||
        requestRef.current !== controller
      ) {
        return;
      }

      if (!response.ok) {
        const parsed =
          errorSchema.safeParse(payload);

        if (parsed.success) {
          if (
            parsed.data.remaining !== undefined
          ) {
            setRemaining(parsed.data.remaining);
          }

          setError(parsed.data.message);
        } else {
          setError(
            "Unable to analyse your CV. Please try again."
          );
        }

        return;
      }

      const parsed =
        successSchema.safeParse(payload);

      if (!parsed.success) {
        setError(
          "The AI returned an invalid report."
        );
        return;
      }

      setAnalysis(parsed.data.analysis);
      setRemaining(parsed.data.remaining);
      setStatus("CV analysis completed.");
    } catch {
      if (
        !controller.signal.aborted &&
        requestRef.current === controller
      ) {
        setError(
          "Unable to analyse your CV. Please try again."
        );
      }
    } finally {
      if (requestRef.current === controller) {
        requestRef.current = null;
        setLoading(false);
      }
    }
  }

  function cancelExtraction() {
    const controller = extractionRef.current;

    if (!controller) {
      return;
    }

    extractionRef.current = null;
    controller.abort();

    setExtracting(false);
    setError("");
    setStatus("PDF extraction cancelled.");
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
    if (
      requestRef.current ||
      extractionRef.current
    ) {
      return;
    }

    setCVText("");
    setJobTitle("");
    setJobDescription("");
    setConsent(false);
    setFileName("");
    setPageCount(null);
    setAnalysis(null);
    setError("");
    setStatus("");

    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  }

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <Link
        href="/ai"
        className="inline-flex items-center gap-2 text-sm font-medium text-muted hover:text-foreground"
      >
        <ArrowLeft className="h-4 w-4" />
        Back to JobTrack AI
      </Link>

      <header className="flex flex-wrap items-start justify-between gap-4">
        <div className="space-y-2">
          <div className="flex items-center gap-3">
            <FileCheck className="h-7 w-7 text-primary" />

            <h1 className="text-2xl font-bold text-foreground sm:text-3xl">
              AI CV Analyser
            </h1>
          </div>

          <p className="text-sm leading-relaxed text-muted">
            Analyse your CV, identify improvement
            opportunities and compare your experience
            against job requirements.
          </p>
        </div>

        {remaining !== null && (
          <span className="rounded-lg border border-border bg-surface px-3 py-2 text-xs text-muted">
            {remaining} AI requests remaining today
          </span>
        )}
      </header>

      <form
        onSubmit={handleSubmit}
        aria-busy={busy}
        className="space-y-6 rounded-2xl border border-border bg-surface p-5 sm:p-6"
      >
        <section className="space-y-3">
          <h2 className="font-semibold text-foreground">
            1. Upload your CV
          </h2>

          <div className="space-y-3 rounded-xl border-2 border-dashed border-border bg-background p-6 text-center">
            <Upload className="mx-auto h-8 w-8 text-primary" />

            <p className="text-sm font-medium text-foreground">
              Upload a PDF CV
            </p>

            <p className="text-xs text-muted">
              PDF only · Maximum 5 MB · Up to 10 pages
            </p>

            <input
              ref={fileInputRef}
              type="file"
              accept=".pdf,application/pdf"
              onChange={handleFileChange}
              disabled={busy}
              aria-label="Upload PDF CV"
              className="sr-only"
              tabIndex={-1}
            />

            <button
              type="button"
              disabled={busy}
              onClick={() =>
                fileInputRef.current?.click()
              }
              className="inline-flex items-center gap-2 rounded-xl border border-border bg-surface px-4 py-2 text-sm font-medium text-foreground hover:bg-surface-secondary disabled:opacity-60"
            >
              {extracting ? (
                <>
                  <LoaderCircle className="h-4 w-4 animate-spin" />
                  Extracting text...
                </>
              ) : (
                <>
                  <Upload className="h-4 w-4" />
                  Choose PDF
                </>
              )}
            </button>

            {extracting && (
              <div>
                <button
                  type="button"
                  onClick={cancelExtraction}
                  className="inline-flex items-center gap-2 rounded-xl border border-control-border bg-surface px-4 py-2 text-sm font-medium text-foreground hover:bg-surface-secondary"
                >
                  <Square className="h-4 w-4" />
                  Cancel extraction
                </button>
              </div>
            )}

            {fileName && (
              <p className="break-all text-xs text-muted">
                Last extracted: {fileName}
                {pageCount !== null
                  ? ` · ${pageCount} page(s)`
                  : ""}
              </p>
            )}
          </div>

          <p className="text-xs leading-relaxed text-muted">
            PDF extraction takes place in your browser.
            The original PDF is not uploaded to our
            server. Scanned PDFs may require manual
            text input.
          </p>
        </section>

        <section className="space-y-3">
          <label
            htmlFor="cv-text"
            className="block font-semibold text-foreground"
          >
            2. Review or paste your CV text
          </label>

          <textarea
            id="cv-text"
            value={cvText}
            onChange={(event) => {
              setCVText(event.target.value);
              clearReport();
            }}
            rows={14}
            required
            minLength={100}
            maxLength={15000}
            disabled={busy}
            placeholder="Paste your CV here or upload a PDF above..."
            className={controlClass}
          />

          <div className="flex flex-wrap justify-between gap-2 text-xs text-muted">
            <span>Minimum 100 characters</span>
            <span>
              {cvText.length.toLocaleString()} / 15,000
            </span>
          </div>

          <div className="flex items-start gap-2 rounded-xl border border-border bg-surface-secondary p-3">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-warning" />

            <p className="text-xs leading-relaxed text-muted">
              Remove your name, email address, phone
              number, home address and any unnecessary
              personal or confidential information.
              Review the extracted text for accuracy.
            </p>
          </div>
        </section>

        <section className="space-y-4">
          <div>
            <h2 className="font-semibold text-foreground">
              3. Compare with a job (optional)
            </h2>

            <p className="mt-1 text-xs text-muted">
              Add a job description to receive a
              weighted job-match assessment.
            </p>
          </div>

          <div className="space-y-2">
            <label
              htmlFor="cv-job-title"
              className="text-sm font-medium text-foreground"
            >
              Target job title
            </label>

            <input
              id="cv-job-title"
              type="text"
              value={jobTitle}
              onChange={(event) => {
                setJobTitle(event.target.value);
                clearReport();
              }}
              maxLength={150}
              disabled={busy}
              placeholder="e.g. Graduate Software Engineer"
              className={controlClass}
            />
          </div>

          <div className="space-y-2">
            <label
              htmlFor="cv-job-description"
              className="text-sm font-medium text-foreground"
            >
              Job description
            </label>

            <textarea
              id="cv-job-description"
              value={jobDescription}
              onChange={(event) => {
                setJobDescription(event.target.value);
                clearReport();
              }}
              rows={8}
              maxLength={10000}
              disabled={busy}
              placeholder="Paste the job description to compare it with your CV..."
              className={controlClass}
            />

            <div className="flex flex-wrap justify-between gap-2 text-xs text-muted">
              <span>
                Optional · Minimum 100 characters
                when provided
              </span>

              <span>
                {jobDescription.length.toLocaleString()} / 10,000
              </span>
            </div>
          </div>
        </section>

        <section className="space-y-3 rounded-xl border border-border bg-surface-secondary p-4">
          <div className="flex items-center gap-2">
            <ShieldCheck className="h-5 w-5 text-primary" />

            <h2 className="text-sm font-semibold text-foreground">
              4. Privacy and AI processing consent
            </h2>
          </div>

          <p className="text-xs leading-relaxed text-muted">
            Your reviewed CV text, optional job title
            and job description will be sent to Google
            Gemini for AI analysis. JobTrack UK does not
            automatically save your CV or report in
            its database. The AI provider processes
            submitted text under its own terms.
          </p>

          <label className="flex cursor-pointer items-start gap-3 text-sm text-foreground">
            <input
              type="checkbox"
              checked={consent}
              onChange={(event) =>
                setConsent(event.target.checked)
              }
              disabled={busy}
              required
              className="mt-1 h-4 w-4 shrink-0 accent-primary"
            />

            <span>
              I have reviewed the text and consent to
              sending it to Google Gemini for CV
              analysis.
                  Google processes submitted information
                  under its own applicable terms.
                  Avoid sensitive or confidential data.
                  AI-generated content may be inaccurate.
            </span>
          </label>
        </section>

        {error && (
          <div
            role="alert"
            className="flex items-start gap-2 rounded-xl border border-danger/30 bg-surface-secondary p-4 text-sm text-danger"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            {error}
          </div>
        )}

        <div className="flex flex-wrap gap-3">
          <button
            type="submit"
            disabled={
              busy ||
              !consent ||
              !validCV ||
              !validJobDescription
            }
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-primary px-5 py-3 text-sm font-semibold text-primary-foreground hover:bg-primary-hover disabled:opacity-50"
          >
            {loading ? (
              <>
                <LoaderCircle className="h-4 w-4 animate-spin" />
                Analysing CV...
              </>
            ) : (
              <>
                <Sparkles className="h-4 w-4" />
                Analyse CV
              </>
            )}
          </button>

          {loading ? (
            <button
              type="button"
              onClick={cancelAnalysis}
              className="inline-flex items-center gap-2 rounded-xl border border-border px-4 py-3 text-sm font-medium text-foreground hover:bg-surface-secondary"
            >
              <Square className="h-4 w-4" />
              Cancel
            </button>
          ) : (
            <button
              type="button"
              disabled={extracting}
              onClick={resetForm}
              className="inline-flex items-center gap-2 rounded-xl border border-border px-4 py-3 text-sm font-medium text-foreground hover:bg-surface-secondary disabled:opacity-50"
            >
              <RotateCcw className="h-4 w-4" />
              Reset
            </button>
          )}
        </div>

        <p
          role="status"
          className="text-xs leading-relaxed text-muted"
        >
          {extracting
            ? "Extracting readable PDF text..."
            : loading
              ? "Generating your CV analysis report..."
              : status}
        </p>
      </form>

      {analysis && (
        <CVAnalysisResults analysis={analysis} />
      )}
    </div>
  );
}
