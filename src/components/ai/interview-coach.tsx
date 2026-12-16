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
  ArrowRight,
  MessagesSquare,
  Sparkles,
  LoaderCircle,
  ShieldCheck,
  AlertCircle,
  RotateCcw,
  Square,
} from "lucide-react";

import {
  INTERVIEW_LIMITS,
  INTERVIEW_TYPES,
  INTERVIEW_LEVELS,
  INTERVIEW_QUESTION_COUNTS,
  interviewSetupSchema,
  interviewAnswerInputSchema,
  interviewQuestionsSchema,
  interviewFeedbackSchema,
  type InterviewSetup,
  type InterviewQuestion,
  type InterviewAnswerRecord,
  type InterviewRequest,
} from "@/lib/ai/interview-coach/schema";

import { InterviewFeedback } from "./interview-feedback";
import { InterviewReport } from "./interview-report";

const remainingSchema = z.number().int().min(0).max(19);

const startResponseSchema = z.object({
  success: z.literal(true),
  action: z.literal("start"),
  questions: interviewQuestionsSchema.shape.questions,
  remaining: remainingSchema,
});

const feedbackResponseSchema = z.object({
  success: z.literal(true),
  action: z.literal("evaluate"),
  feedback: interviewFeedbackSchema,
  remaining: remainingSchema,
});

const errorSchema = z.object({
  success: z.literal(false),
  message: z.string().min(1).max(500),
  remaining: remainingSchema.optional(),
});

const controlClass =
  "w-full rounded-xl border border-border bg-background px-4 py-3 text-sm text-foreground placeholder:text-muted disabled:opacity-60";

const primaryButton =
  "inline-flex items-center justify-center gap-2 rounded-xl bg-primary px-5 py-3 text-sm font-semibold text-primary-foreground hover:bg-primary-hover disabled:opacity-50";

const secondaryButton =
  "inline-flex items-center justify-center gap-2 rounded-xl border border-border px-4 py-3 text-sm font-medium text-foreground hover:bg-surface-secondary disabled:opacity-50";

const panelClass =
  "space-y-5 rounded-2xl border border-border bg-surface p-5 sm:p-6";

type Phase =
  | "setup"
  | "question"
  | "feedback"
  | "complete";

export function InterviewCoach() {
  const [jobTitle, setJobTitle] = useState("");
  const [company, setCompany] = useState("");

  const [interviewType, setInterviewType] =
    useState<InterviewSetup["interviewType"]>("Mixed");

  const [experienceLevel, setExperienceLevel] =
    useState<InterviewSetup["experienceLevel"]>("Graduate");

  const [questionCount, setQuestionCount] =
    useState<InterviewSetup["questionCount"]>(3);

  const [jobDescription, setJobDescription] =
    useState("");

  const [consent, setConsent] = useState(false);

  const [phase, setPhase] = useState<Phase>("setup");

  const [session, setSession] =
    useState<InterviewSetup | null>(null);

  const [questions, setQuestions] =
    useState<InterviewQuestion[]>([]);

  const [currentIndex, setCurrentIndex] = useState(0);

  const [answer, setAnswer] = useState("");

  const [records, setRecords] =
    useState<InterviewAnswerRecord[]>([]);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [status, setStatus] = useState("");

  const [remaining, setRemaining] =
    useState<number | null>(null);

  const requestRef =
    useRef<AbortController | null>(null);

  useEffect(() => {
    return () => {
      requestRef.current?.abort();
      requestRef.current = null;
    };
  }, []);

  const currentQuestion = questions[currentIndex];
  const currentRecord = records[currentIndex];

  const progress = questions.length
    ? Math.round(
        (records.length / questions.length) * 100
      )
    : 0;

  const requiredRequests = questionCount + 1;

  const insufficientQuota =
    remaining !== null &&
    remaining < requiredRequests;

  function clearConsent() {
    setConsent(false);
    setError("");
    setStatus("");
  }

  async function sendRequest(
    request: InterviewRequest,
    onSuccess: (payload: unknown) => void
  ) {
    if (requestRef.current) {
      return;
    }

    const controller = new AbortController();

    requestRef.current = controller;

    setLoading(true);
    setError("");
    setStatus("");

    try {
      const response = await fetch(
        "/api/ai/interview-coach",
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify(request),
          cache: "no-store",
          signal: controller.signal,
        }
      );

      const payload: unknown = await response.json();

      if (
        controller.signal.aborted ||
        requestRef.current !== controller
      ) {
        return;
      }

      if (!response.ok) {
        const parsed = errorSchema.safeParse(payload);

        if (parsed.success) {
          if (parsed.data.remaining !== undefined) {
            setRemaining(parsed.data.remaining);
          }

          setError(parsed.data.message);
        } else {
          setRemaining(null);
          setError("Unable to complete the request.");
        }

        return;
      }

      onSuccess(payload);
    } catch {
      if (
        !controller.signal.aborted &&
        requestRef.current === controller
      ) {
        setRemaining(null);

        setError(
          "Unable to complete the interview request. Please try again."
        );
      }
    } finally {
      if (requestRef.current === controller) {
        requestRef.current = null;
        setLoading(false);
      }
    }
  }

  async function startInterview(
    event: FormEvent<HTMLFormElement>
  ) {
    event.preventDefault();

    if (
      requestRef.current ||
      phase !== "setup"
    ) {
      return;
    }

    const validated = interviewSetupSchema.safeParse({
      jobTitle,
      company,
      interviewType,
      experienceLevel,
      questionCount,
      jobDescription,
      consent,
    });

    if (!validated.success) {
      setError(
        "Provide valid interview settings and processing consent."
      );

      return;
    }

    await sendRequest(
      {
        action: "start",
        setup: validated.data,
      },
      (payload) => {
        const parsed =
          startResponseSchema.safeParse(payload);

        if (
          !parsed.success ||
          parsed.data.questions.length !==
            validated.data.questionCount
        ) {
          setRemaining(null);
          setError("The AI returned invalid questions.");
          return;
        }

        setSession(validated.data);
        setQuestions(parsed.data.questions);
        setRemaining(parsed.data.remaining);

        setRecords([]);
        setCurrentIndex(0);
        setAnswer("");
        setPhase("question");

        setStatus("Your practice interview is ready.");
      }
    );
  }

  async function submitAnswer(
    event: FormEvent<HTMLFormElement>
  ) {
    event.preventDefault();

    if (
      requestRef.current ||
      phase !== "question" ||
      !session ||
      !currentQuestion ||
      !consent
    ) {
      return;
    }

    const validated =
      interviewAnswerInputSchema.safeParse({
        jobTitle: session.jobTitle,
        experienceLevel: session.experienceLevel,
        question: currentQuestion,
        answer,
        consent,
      });

    if (!validated.success) {
      setError("Please provide a valid interview answer.");
      return;
    }

    await sendRequest(
      {
        action: "evaluate",
        input: validated.data,
      },
      (payload) => {
        const parsed =
          feedbackResponseSchema.safeParse(payload);

        if (!parsed.success) {
          setRemaining(null);
          setError("The AI returned invalid feedback.");
          return;
        }

        setRecords((previous) => [
          ...previous,
          {
            question: validated.data.question,
            answer: validated.data.answer,
            feedback: parsed.data.feedback,
          },
        ]);

        setRemaining(parsed.data.remaining);
        setPhase("feedback");

        setStatus("Answer feedback is ready.");
      }
    );
  }

  function nextQuestion() {
    if (
      requestRef.current ||
      phase !== "feedback" ||
      !currentRecord
    ) {
      return;
    }

    setError("");
    setStatus("");
    setAnswer("");

    if (currentIndex + 1 >= questions.length) {
      setPhase("complete");
      setStatus("Practice interview completed.");
      return;
    }

    setCurrentIndex((previous) => previous + 1);
    setPhase("question");
  }

  function cancelRequest() {
    requestRef.current?.abort();
    requestRef.current = null;

    setLoading(false);
    setRemaining(null);
    setError("");

    setStatus(
      "Request cancelled. It may still count towards your daily AI limit."
    );
  }

  function resetInterview() {
    if (requestRef.current) {
      return;
    }

    if (
      phase !== "setup" &&
      phase !== "complete" &&
      !window.confirm(
        "End this interview? Your current progress will be lost."
      )
    ) {
      return;
    }

    setSession(null);
    setQuestions([]);
    setRecords([]);
    setCurrentIndex(0);
    setAnswer("");
    setConsent(false);
    setError("");
    setStatus("");
    setPhase("setup");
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
            <MessagesSquare className="h-7 w-7 text-primary" />

            <h1 className="text-2xl font-bold text-foreground sm:text-3xl">
              AI Interview Coach
            </h1>
          </div>

          <p className="text-sm leading-relaxed text-muted">
            Practise realistic interview questions and
            receive personalised feedback on your answers.
          </p>
        </div>

        {remaining !== null && (
          <span className="rounded-lg border border-border bg-surface px-3 py-2 text-xs text-muted">
            {remaining} AI requests remaining today
          </span>
        )}
      </header>

      {phase === "setup" && (
        <form
          onSubmit={startInterview}
          aria-busy={loading}
          className={panelClass}
        >
          <h2 className="text-lg font-semibold text-foreground">
            Configure your interview
          </h2>

          <div className="grid gap-4 sm:grid-cols-2">
            <label className="space-y-2 text-sm font-medium text-foreground">
              <span>Target job role</span>

              <input
                value={jobTitle}
                onChange={(event) => {
                  setJobTitle(event.target.value);
                  clearConsent();
                }}
                required
                minLength={2}
                maxLength={150}
                disabled={loading}
                placeholder="Graduate Software Engineer"
                className={controlClass}
              />
            </label>

            <label className="space-y-2 text-sm font-medium text-foreground">
              <span>Company (optional)</span>

              <input
                value={company}
                onChange={(event) => {
                  setCompany(event.target.value);
                  clearConsent();
                }}
                maxLength={150}
                disabled={loading}
                placeholder="e.g. Google"
                className={controlClass}
              />
            </label>

            <label className="space-y-2 text-sm font-medium text-foreground">
              <span>Interview type</span>

              <select
                value={interviewType}
                onChange={(event) => {
                  setInterviewType(
                    event.target.value as InterviewSetup["interviewType"]
                  );

                  clearConsent();
                }}
                disabled={loading}
                className={controlClass}
              >
                {INTERVIEW_TYPES.map((type) => (
                  <option key={type} value={type}>
                    {type}
                  </option>
                ))}
              </select>
            </label>

            <label className="space-y-2 text-sm font-medium text-foreground">
              <span>Experience level</span>

              <select
                value={experienceLevel}
                onChange={(event) => {
                  setExperienceLevel(
                    event.target.value as InterviewSetup["experienceLevel"]
                  );

                  clearConsent();
                }}
                disabled={loading}
                className={controlClass}
              >
                {INTERVIEW_LEVELS.map((level) => (
                  <option key={level} value={level}>
                    {level}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <fieldset className="space-y-3" disabled={loading}>
            <legend className="text-sm font-medium text-foreground">
              Number of questions
            </legend>

            <div className="grid grid-cols-3 gap-3">
              {INTERVIEW_QUESTION_COUNTS.map((count) => (
                <label
                  key={count}
                  className={`flex cursor-pointer flex-col items-center gap-2 rounded-xl border p-4 text-center ${
                    questionCount === count
                      ? "border-primary bg-surface-secondary"
                      : "border-border bg-background"
                  }`}
                >
                  <input
                    type="radio"
                    name="question-count"
                    value={count}
                    checked={questionCount === count}
                    onChange={() => {
                      setQuestionCount(count);
                      clearConsent();
                    }}
                    className="accent-primary"
                  />

                  <span className="text-xl font-bold text-foreground">
                    {count}
                  </span>

                  <span className="text-xs text-muted">
                    Questions
                  </span>
                </label>
              ))}
            </div>

            <p className="text-xs text-muted">
              A complete interview requires at least{" "}
              {requiredRequests} AI requests.
            </p>
          </fieldset>

          <label className="block space-y-2 text-sm font-medium text-foreground">
            <span>Job description (optional)</span>

            <textarea
              value={jobDescription}
              onChange={(event) => {
                setJobDescription(event.target.value);
                clearConsent();
              }}
              rows={6}
              maxLength={10000}
              disabled={loading}
              placeholder="Paste a job description to personalise your interview..."
              className={controlClass}
            />

            <span className="block text-right text-xs text-muted">
              {jobDescription.length.toLocaleString()} / 10,000
            </span>
          </label>

          <section className="space-y-3 rounded-xl border border-border bg-surface-secondary p-4">
            <div className="flex items-center gap-2">
              <ShieldCheck className="h-5 w-5 text-primary" />

              <h2 className="text-sm font-semibold text-foreground">
                Privacy and AI processing consent
              </h2>
            </div>

            <p className="text-xs leading-relaxed text-muted">
              Your interview settings and submitted answers
              will be sent to Google Gemini for processing.
              Remove unnecessary personal and confidential
              information. Your interview is not automatically
              saved to the JobTrack UK database.
              The AI provider processes submitted text under
              its own terms.
            </p>

            <label className="flex items-start gap-3 text-sm text-foreground">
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
                I consent to AI processing of my interview
                information and submitted answers.
                  Google processes submitted information
                  under its own applicable terms.
                  Avoid sensitive or confidential data.
                  AI-generated content may be inaccurate.
              </span>
            </label>
          </section>

          {insufficientQuota && (
            <p className="text-sm text-warning">
              Your last reported AI quota may be insufficient
              to complete this interview. Consider fewer questions
              or continue after the daily quota resets at 00:00 UTC.
              The server will verify your current quota.
            </p>
          )}

          <button
            type="submit"
            disabled={
              loading ||
              !consent ||
              jobTitle.trim().length < 2
            }
            className={primaryButton}
          >
            {loading ? (
              <LoaderCircle className="h-4 w-4 animate-spin" />
            ) : (
              <Sparkles className="h-4 w-4" />
            )}

            {loading
              ? "Preparing interview..."
              : "Start practice interview"}
          </button>
        </form>
      )}

      {phase !== "setup" && session && (
        <section className={panelClass}>
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h2 className="font-semibold text-foreground">
                {session.jobTitle}
              </h2>

              <p className="mt-1 text-xs text-muted">
                {session.company || "General practice"} ·{" "}
                {session.interviewType} ·{" "}
                {session.experienceLevel}
              </p>
            </div>

            <span className="text-sm font-medium text-primary">
              {records.length} / {questions.length} answered
            </span>
          </div>

          <progress
            value={progress}
            max={100}
            aria-label="Interview completion progress"
            className="h-2 w-full accent-primary"
          />

          <p className="text-xs text-muted">
            {progress}% completed
          </p>
        </section>
      )}

      {phase === "question" && currentQuestion && (
        <form
          onSubmit={submitAnswer}
          aria-busy={loading}
          className={panelClass}
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-semibold text-foreground">
              Question {currentIndex + 1} of {questions.length}
            </h2>

            <span className="rounded-lg bg-surface-secondary px-3 py-1 text-xs text-muted">
              {currentQuestion.category}
            </span>
          </div>

          <p className="text-xs font-medium text-primary">
            {currentQuestion.topic}
          </p>

          <p className="rounded-xl border border-border bg-background p-5 text-base font-medium leading-relaxed text-foreground">
            {currentQuestion.question}
          </p>

          <label className="block space-y-2 text-sm font-medium text-foreground">
            <span>Your answer</span>

            <textarea
              value={answer}
              onChange={(event) =>
                setAnswer(event.target.value)
              }
              rows={8}
              required
              minLength={INTERVIEW_LIMITS.minAnswerLength}
              maxLength={INTERVIEW_LIMITS.maxAnswerLength}
              disabled={loading}
              placeholder="Enter your interview answer..."
              className={controlClass}
            />
          </label>

          <div className="flex justify-between gap-2 text-xs text-muted">
            <span>Minimum 10 characters</span>

            <span>
              {answer.length.toLocaleString()} / 4,000
            </span>
          </div>

          <p className="text-xs text-muted">
            Your answer will be sent to Google Gemini
            for evaluation. Do not include confidential
            or unnecessary personal information.
          </p>

          {remaining === 0 && (
            <p className="text-sm text-warning">
              Your last reported AI quota is exhausted.
              Keep this page open to retain your progress.
              You can retry after the daily quota resets at
              00:00 UTC without restarting the interview.
            </p>
          )}

          <button
            type="submit"
            disabled={
              loading ||
              !consent ||
              answer.trim().length <
                INTERVIEW_LIMITS.minAnswerLength
            }
            className={primaryButton}
          >
            {loading ? (
              <LoaderCircle className="h-4 w-4 animate-spin" />
            ) : (
              <Sparkles className="h-4 w-4" />
            )}

            {loading
              ? "Evaluating answer..."
              : "Submit answer"}
          </button>
        </form>
      )}

      {phase === "feedback" && currentRecord && (
        <section className={panelClass}>
          <InterviewFeedback record={currentRecord} />

          <button
            type="button"
            onClick={nextQuestion}
            className={primaryButton}
          >
            {currentIndex + 1 === questions.length
              ? "View interview report"
              : "Next question"}

            <ArrowRight className="h-4 w-4" />
          </button>
        </section>
      )}

      {phase === "complete" && session && (
        <section className={panelClass}>
          <InterviewReport
            session={session}
            records={records}
          />
        </section>
      )}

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
        {loading ? (
          <button
            type="button"
            onClick={cancelRequest}
            className={secondaryButton}
          >
            <Square className="h-4 w-4" />
            Cancel request
          </button>
        ) : phase !== "setup" ? (
          <button
            type="button"
            onClick={resetInterview}
            className={secondaryButton}
          >
            <RotateCcw className="h-4 w-4" />

            {phase === "complete"
              ? "Start another interview"
              : "End interview"}
          </button>
        ) : null}
      </div>

      <p role="status" className="text-xs text-muted">
        {loading
          ? phase === "setup"
            ? "Generating interview questions..."
            : "Evaluating your interview answer..."
          : status}
      </p>

      <p className="text-xs leading-relaxed text-muted">
        Interview sessions are temporary. Refreshing or
        leaving this page will clear your current progress.
        Practice questions are AI-generated and are not
        verified company interview questions.
      </p>
    </div>
  );
}
