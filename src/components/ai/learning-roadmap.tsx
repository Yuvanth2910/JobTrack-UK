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
  GraduationCap,
  Sparkles,
  Clock3,
  CalendarDays,
  ShieldCheck,
  LoaderCircle,
  AlertCircle,
  RotateCcw,
  Square,
} from "lucide-react";

import {
  ROADMAP_LIMITS,
  ROADMAP_LEVELS,
  ROADMAP_DURATIONS,
  roadmapInputSchema,
  roadmapResultSchema,
  type RoadmapInput,
  type RoadmapResult,
} from "@/lib/ai/learning-roadmap/schema";

import { RoadmapResults } from "./roadmap-results";

const remainingSchema = z.number().int().min(0).max(19);

const successSchema = z.object({
  success: z.literal(true),
  roadmap: roadmapResultSchema,
  remaining: remainingSchema,
});

const errorSchema = z.object({
  success: z.literal(false),
  message: z.string().min(1).max(500),
  remaining: remainingSchema.optional(),
});

const controlClass =
  "w-full rounded-xl border border-control-border bg-background px-4 py-3 text-sm text-foreground outline-none placeholder:text-muted focus:border-primary focus:ring-2 focus:ring-primary/20 disabled:opacity-60";

const primaryButton =
  "inline-flex items-center justify-center gap-2 rounded-xl bg-primary px-5 py-3 text-sm font-semibold text-primary-foreground transition-colors hover:bg-primary-hover disabled:opacity-50";

const secondaryButton =
  "inline-flex items-center justify-center gap-2 rounded-xl border border-control-border px-4 py-3 text-sm font-medium text-foreground transition-colors hover:bg-surface-secondary disabled:opacity-50";

const panelClass =
  "rounded-2xl border border-border bg-surface p-5 sm:p-6";

type GeneratedRoadmap = {
  roadmap: RoadmapResult;
  weeklyHours: number;
  generationId: number;
};

export function LearningRoadmap() {
  const [jobTitle, setJobTitle] = useState("");
  const [currentSkills, setCurrentSkills] = useState("");

  const [experienceLevel, setExperienceLevel] =
    useState<RoadmapInput["experienceLevel"]>("Graduate");

  const [duration, setDuration] =
    useState<RoadmapInput["duration"]>(8);

  const [weeklyHours, setWeeklyHours] = useState(10);

  const [jobDescription, setJobDescription] =
    useState("");

  const [learningGoals, setLearningGoals] =
    useState("");

  const [consent, setConsent] = useState(false);
  const [loading, setLoading] = useState(false);

  const [result, setResult] =
    useState<GeneratedRoadmap | null>(null);

  const [remaining, setRemaining] =
    useState<number | null>(null);

  const [error, setError] = useState("");
  const [status, setStatus] = useState("");

  const requestRef = useRef<AbortController | null>(null);
  const generationRef = useRef(0);

  useEffect(() => {
    return () => {
      requestRef.current?.abort();
      requestRef.current = null;
    };
  }, []);

  function clearConsent() {
    setConsent(false);
    setError("");
    setStatus("");
  }

  function changeField<T>(
    setter: (value: T) => void,
    value: T
  ) {
    setter(value);
    clearConsent();
  }

  async function generateRoadmap(
    event: FormEvent<HTMLFormElement>
  ) {
    event.preventDefault();

    if (requestRef.current || !consent) {
      return;
    }

    setError("");
    setStatus("");

    const validated = roadmapInputSchema.safeParse({
      jobTitle,
      currentSkills,
      experienceLevel,
      duration,
      weeklyHours,
      jobDescription,
      learningGoals,
      consent,
    });

    if (!validated.success) {
      setError(
        "Please check your learning preferences and study availability."
      );

      return;
    }

    if (
      result &&
      !window.confirm(
        "Generate a new roadmap? Your existing roadmap and progress will be replaced if generation succeeds."
      )
    ) {
      return;
    }

    const controller = new AbortController();

    requestRef.current = controller;

    setLoading(true);
    setStatus("Generating your personalised learning roadmap...");

    try {
      const response = await fetch(
        "/api/ai/learning-roadmap",
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          cache: "no-store",
          signal: controller.signal,
          body: JSON.stringify(validated.data),
        }
      );

      const body: unknown = await response.json();

      if (requestRef.current !== controller) {
        return;
      }

      if (!response.ok) {
        const failure = errorSchema.safeParse(body);

        setError(
          failure.success
            ? failure.data.message
            : "Unable to generate your roadmap. Please try again."
        );

        setRemaining(
          failure.success
            ? failure.data.remaining ?? null
            : null
        );

        setStatus("");
        return;
      }

      const success = successSchema.safeParse(body);

      if (!success.success) {
        setRemaining(null);
        setError("The server returned an invalid roadmap.");
        setStatus("");
        return;
      }

      generationRef.current += 1;

      setResult({
        roadmap: success.data.roadmap,
        weeklyHours: validated.data.weeklyHours,
        generationId: generationRef.current,
      });

      setRemaining(success.data.remaining);

      setStatus(
        "Your personalised learning roadmap is ready."
      );
    } catch {
      if (requestRef.current !== controller) {
        return;
      }

      setRemaining(null);
      setError(
        "Unable to generate your roadmap. Please try again."
      );
      setStatus("");
    } finally {
      if (requestRef.current === controller) {
        requestRef.current = null;
        setLoading(false);
      }
    }
  }

  function cancelGeneration() {
    const controller = requestRef.current;

    if (!controller) {
      return;
    }

    requestRef.current = null;
    controller.abort();

    setLoading(false);
    setRemaining(null);
    setError("");

    setStatus(
      "Generation stopped. The request may still count towards your daily AI quota."
    );
  }

  function resetForm() {
    if (requestRef.current) {
      return;
    }

    if (
      result &&
      !window.confirm(
        "Clear your roadmap and all learning progress?"
      )
    ) {
      return;
    }

    setJobTitle("");
    setCurrentSkills("");
    setExperienceLevel("Graduate");
    setDuration(8);
    setWeeklyHours(10);
    setJobDescription("");
    setLearningGoals("");
    setConsent(false);
    setResult(null);
    setError("");
    setStatus("");
  }

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <Link
        href="/ai"
        className="inline-flex items-center gap-2 text-sm font-medium text-muted transition-colors hover:text-foreground"
      >
        <ArrowLeft className="size-4" />
        Back to JobTrack AI
      </Link>

      <header className="flex flex-wrap items-start justify-between gap-4">
        <div className="flex items-start gap-4">
          <div className="rounded-2xl bg-primary/10 p-3 text-primary">
            <GraduationCap className="size-7" />
          </div>

          <div>
            <h1 className="text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
              AI Learning Roadmap
            </h1>

            <p className="mt-2 text-sm leading-relaxed text-muted">
              Build the skills your next career needs with a
              personalised, practical learning plan.
            </p>
          </div>
        </div>

        {remaining !== null && (
          <div className="rounded-xl border border-border bg-surface px-4 py-3">
            <p className="text-xs text-muted">
              Last reported AI quota
            </p>

            <p className="mt-1 text-sm font-semibold text-foreground">
              {remaining} requests remaining today
            </p>
          </div>
        )}
      </header>

      <form
        onSubmit={generateRoadmap}
        className={`${panelClass} space-y-6`}
      >
        <div>
          <h2 className="text-lg font-semibold text-foreground">
            Your learning preferences
          </h2>

          <p className="mt-1 text-sm text-muted">
            Tell us about your current skills, target role and
            available study time.
          </p>
        </div>

        <fieldset
          disabled={loading}
          className="space-y-6"
        >
          <legend className="sr-only">
            Learning roadmap preferences
          </legend>

          <label className="block space-y-2">
            <span className="text-sm font-medium text-foreground">
              Target job role *
            </span>

            <input
              required
              minLength={2}
              maxLength={ROADMAP_LIMITS.maxRoleLength}
              value={jobTitle}
              onChange={(event) =>
                changeField(setJobTitle, event.target.value)
              }
              placeholder="e.g. Graduate Software Engineer"
              className={controlClass}
            />
          </label>

          <label className="block space-y-2">
            <span className="text-sm font-medium text-foreground">
              Current skills
            </span>

            <textarea
              rows={4}
              maxLength={ROADMAP_LIMITS.maxSkillsLength}
              value={currentSkills}
              onChange={(event) =>
                changeField(
                  setCurrentSkills,
                  event.target.value
                )
              }
              placeholder="e.g. React, TypeScript, SQL, Git and basic Python"
              className={controlClass}
            />

            <span className="block text-right text-xs text-muted">
              {currentSkills.length}/{ROADMAP_LIMITS.maxSkillsLength}
            </span>
          </label>

          <div className="grid gap-5 sm:grid-cols-2">
            <label className="block space-y-2">
              <span className="text-sm font-medium text-foreground">
                Experience level
              </span>

              <select
                value={experienceLevel}
                onChange={(event) =>
                  changeField(
                    setExperienceLevel,
                    event.target.value as RoadmapInput["experienceLevel"]
                  )
                }
                className={controlClass}
              >
                {ROADMAP_LEVELS.map((level) => (
                  <option key={level} value={level}>
                    {level}
                  </option>
                ))}
              </select>
            </label>

            <label className="block space-y-2">
              <span className="text-sm font-medium text-foreground">
                Available study hours per week
              </span>

              <input
                type="number"
                required
                min={ROADMAP_LIMITS.minWeeklyHours}
                max={ROADMAP_LIMITS.maxWeeklyHours}
                step={1}
                value={
                  Number.isFinite(weeklyHours)
                    ? weeklyHours
                    : ""
                }
                onChange={(event) =>
                  changeField(
                    setWeeklyHours,
                    event.target.valueAsNumber
                  )
                }
                className={controlClass}
              />
            </label>
          </div>

          <div className="space-y-3">
            <p className="text-sm font-medium text-foreground">
              Roadmap duration
            </p>

            <div
              role="group"
              aria-label="Roadmap duration"
              className="grid grid-cols-3 gap-3"
            >
              {ROADMAP_DURATIONS.map((weeks) => (
                <button
                  key={weeks}
                  type="button"
                  aria-pressed={duration === weeks}
                  onClick={() =>
                    changeField(setDuration, weeks)
                  }
                  className={`rounded-xl border p-4 text-center transition-colors ${
                    duration === weeks
                      ? "border-primary bg-primary/5 text-primary"
                      : "border-control-border text-foreground hover:bg-surface-secondary"
                  }`}
                >
                  <CalendarDays className="mx-auto mb-2 size-5" />

                  <span className="block text-sm font-semibold">
                    {weeks} weeks
                  </span>
                </button>
              ))}
            </div>
          </div>

          <div className="flex items-center gap-3 rounded-xl border border-border bg-surface-secondary p-4">
            <Clock3 className="size-5 shrink-0 text-primary" />

            <div>
              <p className="text-sm font-semibold text-foreground">
                {Number.isInteger(weeklyHours) &&
                weeklyHours >= 1 &&
                weeklyHours <= 40
                  ? `${duration * weeklyHours} total available study hours`
                  : "Enter a valid weekly study budget"}
              </p>

              <p className="mt-1 text-xs text-muted">
                Generated tasks must stay within your weekly
                study budget.
              </p>
            </div>
          </div>

          <label className="block space-y-2">
            <span className="text-sm font-medium text-foreground">
              Target job description (optional)
            </span>

            <textarea
              rows={5}
              maxLength={ROADMAP_LIMITS.maxJobDescriptionLength}
              value={jobDescription}
              onChange={(event) =>
                changeField(
                  setJobDescription,
                  event.target.value
                )
              }
              placeholder="Paste a job description to identify relevant learning priorities."
              className={controlClass}
            />

            <span className="block text-right text-xs text-muted">
              {jobDescription.length}/{ROADMAP_LIMITS.maxJobDescriptionLength}
            </span>
          </label>

          <label className="block space-y-2">
            <span className="text-sm font-medium text-foreground">
              Learning goals (optional)
            </span>

            <textarea
              rows={4}
              maxLength={ROADMAP_LIMITS.maxLearningGoalsLength}
              value={learningGoals}
              onChange={(event) =>
                changeField(
                  setLearningGoals,
                  event.target.value
                )
              }
              placeholder="e.g. Improve problem solving, learn backend development and build portfolio projects."
              className={controlClass}
            />

            <span className="block text-right text-xs text-muted">
              {learningGoals.length}/{ROADMAP_LIMITS.maxLearningGoalsLength}
            </span>
          </label>

          <div className="rounded-xl border border-border bg-surface-secondary p-4">
            <div className="flex items-center gap-2 text-sm font-semibold text-foreground">
              <ShieldCheck className="size-5 text-primary" />
              Privacy and AI processing
            </div>

            <p className="mt-2 text-xs leading-relaxed text-muted">
              Your supplied learning preferences will be sent
              to the configured Google Gemini AI service.
              Do not include passwords, confidential employer
              information or sensitive personal details.
              Roadmaps and task progress are not permanently
              saved by JobTrack UK.
                  Google processes submitted information
                  under its own applicable terms.
                  Avoid sensitive or confidential data.
                  AI-generated content may be inaccurate.
            </p>

            <label className="mt-4 flex cursor-pointer items-start gap-3">
              <input
                type="checkbox"
                checked={consent}
                onChange={(event) =>
                  setConsent(event.target.checked)
                }
                className="mt-0.5 size-4 shrink-0 accent-primary"
              />

              <span className="text-sm text-foreground">
                I consent to AI processing of the information
                provided above.
              </span>
            </label>
          </div>
        </fieldset>

        {remaining === 0 && (
          <p className="rounded-xl border border-warning/30 bg-warning/5 p-4 text-sm text-muted">
            Your last reported AI quota is exhausted.
            You can retry after the daily quota resets.
            The server will verify your current allowance.
          </p>
        )}

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="submit"
            disabled={
              loading ||
              !consent ||
              jobTitle.trim().length < 2 ||
              !Number.isInteger(weeklyHours) ||
              weeklyHours < 1 ||
              weeklyHours > 40
            }
            className={primaryButton}
          >
            {loading ? (
              <LoaderCircle className="size-4 motion-safe:animate-spin" />
            ) : (
              <Sparkles className="size-4" />
            )}

            {loading
              ? "Generating roadmap..."
              : result
                ? "Regenerate roadmap"
                : "Generate learning roadmap"}
          </button>

          {loading && (
            <button
              type="button"
              onClick={cancelGeneration}
              className={secondaryButton}
            >
              <Square className="size-4" />
              Stop generation
            </button>
          )}

          <button
            type="button"
            disabled={loading}
            onClick={resetForm}
            className={secondaryButton}
          >
            <RotateCcw className="size-4" />
            Reset
          </button>
        </div>

        {error && (
          <div
            role="alert"
            className="flex items-start gap-3 rounded-xl border border-danger/30 bg-danger/5 p-4 text-sm text-danger"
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

      {result && (
        <RoadmapResults
          key={result.generationId}
          roadmap={result.roadmap}
          weeklyHours={result.weeklyHours}
        />
      )}
    </div>
  );
}
