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
  PenLine,
  FileText,
  Mail,
  Clock3,
  Handshake,
  MessageSquare,
  UserRound,
  Sparkles,
  LoaderCircle,
  ShieldCheck,
  AlertCircle,
  Copy,
  Check,
  RotateCcw,
  Square,
  Lightbulb,
} from "lucide-react";

import {
  WRITING_TYPES,
  WRITING_TONES,
  WRITING_LENGTHS,
  WRITING_LIMITS,
  writingInputSchema,
  writingResultSchema,
  type WritingType,
  type WritingTone,
  type WritingLength,
  type WritingResult,
} from "@/lib/ai/writing-assistant/schema";

const remainingSchema = z.number().int().min(0).max(19);

const successSchema = z.object({
  success: z.literal(true),
  writing: writingResultSchema,
  remaining: remainingSchema,
});

const errorSchema = z.object({
  success: z.literal(false),
  message: z.string().min(1).max(500),
  remaining: remainingSchema.optional(),
});

const templates = [
  {
    type: "Cover Letter",
    icon: FileText,
    description: "Tailored job application letters.",
  },
  {
    type: "Recruiter Email",
    icon: Mail,
    description: "Professional recruiter outreach.",
  },
  {
    type: "Follow-up Email",
    icon: Clock3,
    description: "Polite application status enquiries.",
  },
  {
    type: "Interview Thank You",
    icon: Handshake,
    description: "Professional post-interview emails.",
  },
  {
    type: "LinkedIn Message",
    icon: MessageSquare,
    description: "Networking and referral messages.",
  },
  {
    type: "Professional Summary",
    icon: UserRound,
    description: "CV and professional profile summaries.",
  },
] as const;

const controlClass =
  "w-full rounded-xl border border-control-border bg-background px-4 py-3 text-sm text-foreground outline-none placeholder:text-muted focus:border-primary focus:ring-2 focus:ring-primary/20 disabled:opacity-60";

const primaryButton =
  "inline-flex items-center justify-center gap-2 rounded-xl bg-primary px-5 py-3 text-sm font-semibold text-primary-foreground transition hover:bg-primary-hover disabled:cursor-not-allowed disabled:opacity-50";

const secondaryButton =
  "inline-flex items-center justify-center gap-2 rounded-xl border border-border bg-surface px-4 py-3 text-sm font-medium text-foreground transition hover:bg-surface-secondary disabled:opacity-50";

const panelClass =
  "space-y-5 rounded-2xl border border-border bg-surface p-5 sm:p-6";

export function WritingAssistant() {
  const [writingType, setWritingType] =
    useState<WritingType>(WRITING_TYPES[0]);

  const [tone, setTone] =
    useState<WritingTone>("Professional");

  const [length, setLength] =
    useState<WritingLength>("Medium");

  const [fullName, setFullName] = useState("");
  const [jobTitle, setJobTitle] = useState("");
  const [company, setCompany] = useState("");
  const [recipientName, setRecipientName] = useState("");
  const [skills, setSkills] = useState("");
  const [experience, setExperience] = useState("");
  const [jobDescription, setJobDescription] = useState("");
  const [additionalContext, setAdditionalContext] =
    useState("");

  const [consent, setConsent] = useState(false);
  const [loading, setLoading] = useState(false);

  const [result, setResult] =
    useState<WritingResult | null>(null);

  const [resultType, setResultType] =
    useState<WritingType | null>(null);

  const [subject, setSubject] = useState("");
  const [content, setContent] = useState("");

  const [remaining, setRemaining] =
    useState<number | null>(null);

  const [error, setError] = useState("");
  const [status, setStatus] = useState("");

  const copyRequestRef = useRef(0);

  const [copyStatus, setCopyStatus] =
    useState<"idle" | "copied" | "error">("idle");

  const requestRef =
    useRef<AbortController | null>(null);

  useEffect(() => {
    return () => {
      requestRef.current?.abort();
      requestRef.current = null;
    };
  }, []);

  const wordCount = content.trim()
    ? content.trim().split(/\s+/).length
    : 0;

  const isEdited =
    result !== null &&
    (
      content !== result.content ||
      subject !== (result.subject ?? "")
    );

  function clearConsent() {
    setConsent(false);
    setError("");
    setStatus("");
  }

  function changeField(
    setter: (value: string) => void,
    value: string
  ) {
    setter(value);
    clearConsent();
  }

  async function generateDraft(event: FormEvent) {
    event.preventDefault();

    if (requestRef.current || !consent) {
      return;
    }

    const validated = writingInputSchema.safeParse({
      writingType,
      tone,
      length,
      fullName,
      jobTitle,
      company,
      recipientName,
      skills,
      experience,
      jobDescription,
      additionalContext,
      consent,
    });

    if (!validated.success) {
      setError(
        validated.error.issues[0]?.message ??
          "Please check your writing details."
      );

      return;
    }

    if (
      isEdited &&
      !window.confirm(
        "Generating a new draft will replace your current edits if generation succeeds. Continue?"
      )
    ) {
      return;
    }

    const controller = new AbortController();

    requestRef.current = controller;

    setLoading(true);
    setError("");
    setStatus("");
    copyRequestRef.current += 1;
    setCopyStatus("idle");

    try {
      const response = await fetch(
        "/api/ai/writing-assistant",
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
          setError(parsed.data.message);
          setRemaining(parsed.data.remaining ?? null);
        } else {
          setError(
            "Unable to generate your draft. Please try again."
          );
          setRemaining(null);
        }

        return;
      }

      const parsed = successSchema.safeParse(payload);

      if (!parsed.success) {
        setRemaining(null);

        setError(
          "The server returned an invalid draft. Please try again."
        );

        return;
      }

      setResult(parsed.data.writing);
      setResultType(validated.data.writingType);
      setSubject(parsed.data.writing.subject ?? "");
      setContent(parsed.data.writing.content);
      setRemaining(parsed.data.remaining);

      setStatus(
        "Your draft is ready. Review and edit it before sending."
      );
    } catch {
      if (
        !controller.signal.aborted &&
        requestRef.current === controller
      ) {
        setRemaining(null);

        setError(
          "Unable to generate your draft. Please check your connection and try again."
        );
      }
    } finally {
      if (requestRef.current === controller) {
        requestRef.current = null;
        setLoading(false);
      }
    }
  }

  function cancelGeneration() {
    requestRef.current?.abort();
    requestRef.current = null;

    setLoading(false);
    setRemaining(null);
    setError("");

    setStatus(
      "Generation stopped. The request may still count towards your daily quota."
    );
  }

  async function copyDraft() {
    if (!content.trim()) {
      return;
    }

    const draft = subject.trim()
      ? `Subject: ${subject.trim()}\n\n${content}`
      : content;

    const copyRequest = ++copyRequestRef.current;

    try {
      await navigator.clipboard.writeText(draft);
      if (copyRequest !== copyRequestRef.current) return;
      setCopyStatus("copied");
    } catch {
      if (copyRequest !== copyRequestRef.current) return;
      setCopyStatus("error");
    }
  }

  function restoreDraft() {
    if (!result) {
      return;
    }

    if (
      isEdited &&
      !window.confirm(
        "Discard your edits and restore the original AI draft?"
      )
    ) {
      return;
    }

    setSubject(result.subject ?? "");
    setContent(result.content);
    copyRequestRef.current += 1;
    setCopyStatus("idle");
    setStatus("Original draft restored.");
  }

  function resetForm() {
    if (requestRef.current) {
      return;
    }

    if (
      (result || fullName || jobTitle || company ||
        recipientName || skills || experience ||
        jobDescription || additionalContext) &&
      !window.confirm(
        "Clear your writing details and generated draft?"
      )
    ) {
      return;
    }

    setWritingType("Cover Letter");
    setTone("Professional");
    setLength("Medium");

    setFullName("");
    setJobTitle("");
    setCompany("");
    setRecipientName("");
    setSkills("");
    setExperience("");
    setJobDescription("");
    setAdditionalContext("");

    setConsent(false);
    setResult(null);
    setResultType(null);
    setSubject("");
    setContent("");
    setError("");
    setStatus("");
    copyRequestRef.current += 1;
    setCopyStatus("idle");
  }

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <Link
        href="/ai"
        className="inline-flex items-center gap-2 text-sm text-muted transition hover:text-foreground"
      >
        <ArrowLeft className="h-4 w-4" />
        Back to JobTrack AI
      </Link>

      <header className="flex flex-wrap items-start justify-between gap-4">
        <div className="flex items-start gap-4">
          <div className="rounded-2xl bg-primary/10 p-3 text-primary">
            <PenLine className="h-7 w-7" />
          </div>

          <div>
            <h1 className="text-2xl font-bold text-foreground sm:text-3xl">
              Writing Assistant
            </h1>

            <p className="mt-2 text-sm text-muted">
              Create personalised professional content
              for your job search.
            </p>
          </div>
        </div>

        {remaining !== null && (
          <span className="rounded-full border border-border bg-surface px-3 py-2 text-xs text-muted">
            Last reported quota: {remaining} remaining
          </span>
        )}
      </header>

      <form
        onSubmit={generateDraft}
        className="space-y-6"
      >
        <fieldset
          disabled={loading}
          className="min-w-0 space-y-6"
        >
          <legend className="sr-only">
            Writing assistant preferences
          </legend>
          <section className={panelClass}>
            <div>
              <h2 className="font-semibold text-foreground">
                Choose a writing template
              </h2>

              <p className="mt-1 text-sm text-muted">
                Select the type of content you want to create.
              </p>
            </div>

            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {templates.map((template) => {
                const Icon = template.icon;

                const selected =
                  writingType === template.type;

                return (
                  <button
                    key={template.type}
                    type="button"
                    aria-pressed={selected}
                    onClick={() => {
                      setWritingType(template.type);
                      clearConsent();
                    }}
                    className={`rounded-xl border p-4 text-left transition ${
                      selected
                        ? "border-primary bg-primary/10"
                        : "border-border hover:bg-surface-secondary"
                    }`}
                  >
                    <Icon className="mb-3 h-5 w-5 text-primary" />

                    <span className="block text-sm font-semibold text-foreground">
                      {template.type}
                    </span>

                    <span className="mt-1 block text-xs leading-relaxed text-muted">
                      {template.description}
                    </span>
                  </button>
                );
              })}
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <label className="space-y-2">
                <span className="text-sm font-medium text-foreground">
                  Writing tone
                </span>

                <select
                  value={tone}
                  onChange={(event) => {
                    setTone(
                      event.target.value as WritingTone
                    );
                    clearConsent();
                  }}
                  className={controlClass}
                >
                  {WRITING_TONES.map((value) => (
                    <option key={value} value={value}>
                      {value}
                    </option>
                  ))}
                </select>
              </label>

              <label className="space-y-2">
                <span className="text-sm font-medium text-foreground">
                  Content length
                </span>

                <select
                  value={length}
                  onChange={(event) => {
                    setLength(
                      event.target.value as WritingLength
                    );
                    clearConsent();
                  }}
                  className={controlClass}
                >
                  {WRITING_LENGTHS.map((value) => (
                    <option key={value} value={value}>
                      {value}
                    </option>
                  ))}
                </select>
              </label>
            </div>
          </section>

          <section className={panelClass}>
            <div>
              <h2 className="font-semibold text-foreground">
                Personalise your draft
              </h2>

              <p className="mt-1 text-sm text-muted">
                Provide accurate information for a more
                relevant and personalised result.
              </p>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <label className="space-y-2">
                <span className="text-sm font-medium text-foreground">
                  Target job role *
                </span>

                <input
                  required
                  minLength={2}
                  maxLength={WRITING_LIMITS.maxRoleLength}
                  value={jobTitle}
                  onChange={(event) =>
                    changeField(
                      setJobTitle,
                      event.target.value
                    )
                  }
                  placeholder="Graduate Software Engineer"
                  className={controlClass}
                />
              </label>

              <label className="space-y-2">
                <span className="text-sm font-medium text-foreground">
                  Company (optional)
                </span>

                <input
                  maxLength={WRITING_LIMITS.maxCompanyLength}
                  value={company}
                  onChange={(event) =>
                    changeField(
                      setCompany,
                      event.target.value
                    )
                  }
                  placeholder="Company name"
                  className={controlClass}
                />
              </label>

              <label className="space-y-2">
                <span className="text-sm font-medium text-foreground">
                  Your name (optional)
                </span>

                <input
                  autoComplete="name"
                  maxLength={WRITING_LIMITS.maxNameLength}
                  value={fullName}
                  onChange={(event) =>
                    changeField(
                      setFullName,
                      event.target.value
                    )
                  }
                  placeholder="Your full name"
                  className={controlClass}
                />
              </label>

              <label className="space-y-2">
                <span className="text-sm font-medium text-foreground">
                  Recipient name (optional)
                </span>

                <input
                  maxLength={WRITING_LIMITS.maxRecipientLength}
                  value={recipientName}
                  onChange={(event) =>
                    changeField(
                      setRecipientName,
                      event.target.value
                    )
                  }
                  placeholder="Recruiter or hiring manager"
                  className={controlClass}
                />
              </label>
            </div>

            <label className="block space-y-2">
              <span className="text-sm font-medium text-foreground">
                Relevant skills (optional)
              </span>

              <textarea
                rows={3}
                maxLength={WRITING_LIMITS.maxSkillsLength}
                value={skills}
                onChange={(event) =>
                  changeField(
                    setSkills,
                    event.target.value
                  )
                }
                placeholder="React, TypeScript, SQL, communication..."
                className={`${controlClass} resize-y`}
              />

              <span className="block text-right text-xs text-muted">
                {skills.length.toLocaleString()} /{" "}
                {WRITING_LIMITS.maxSkillsLength.toLocaleString()}
              </span>
            </label>

            <label className="block space-y-2">
              <span className="text-sm font-medium text-foreground">
                Experience and achievements (optional)
              </span>

              <textarea
                rows={5}
                maxLength={WRITING_LIMITS.maxExperienceLength}
                value={experience}
                onChange={(event) =>
                  changeField(
                    setExperience,
                    event.target.value
                  )
                }
                placeholder="Describe your genuine education, projects, internships and achievements."
                className={`${controlClass} resize-y`}
              />

              <span className="block text-right text-xs text-muted">
                {experience.length.toLocaleString()} /{" "}
                {WRITING_LIMITS.maxExperienceLength.toLocaleString()}
              </span>
            </label>

            <label className="block space-y-2">
              <span className="text-sm font-medium text-foreground">
                Job description (optional)
              </span>

              <textarea
                rows={6}
                maxLength={WRITING_LIMITS.maxJobDescriptionLength}
                value={jobDescription}
                onChange={(event) =>
                  changeField(
                    setJobDescription,
                    event.target.value
                  )
                }
                placeholder="Paste the relevant job description here."
                className={`${controlClass} resize-y`}
              />

              <span className="block text-right text-xs text-muted">
                {jobDescription.length.toLocaleString()} /{" "}
                {WRITING_LIMITS.maxJobDescriptionLength.toLocaleString()}
              </span>
            </label>

            <label className="block space-y-2">
              <span className="text-sm font-medium text-foreground">
                Additional context (optional)
              </span>

              <textarea
                rows={4}
                maxLength={WRITING_LIMITS.maxAdditionalContextLength}
                value={additionalContext}
                onChange={(event) =>
                  changeField(
                    setAdditionalContext,
                    event.target.value
                  )
                }
                placeholder="Application dates, interview discussion, reasons for interest or specific requests."
                className={`${controlClass} resize-y`}
              />

              <span className="block text-right text-xs text-muted">
                {additionalContext.length.toLocaleString()} /{" "}
                {WRITING_LIMITS.maxAdditionalContextLength.toLocaleString()}
              </span>
            </label>
          </section>

          <section className={panelClass}>
            <div className="flex items-start gap-3">
              <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-primary" />

              <div className="space-y-2">
                <h2 className="text-sm font-semibold text-foreground">
                  Privacy and AI processing
                </h2>

                <p className="text-xs leading-relaxed text-muted">
                  Your supplied writing details are sent
                  to Google Gemini for processing.
                  Avoid confidential information, credentials
                  and unnecessary personal details.
                  Drafts are not saved to the JobTrack UK
                  application database.
                  Google processes submitted information
                  under its own applicable terms.
                  Avoid sensitive or confidential data.
                  AI-generated content may be inaccurate.
                </p>
              </div>
            </div>

            <label className="flex cursor-pointer items-start gap-3">
              <input
                type="checkbox"
                checked={consent}
                onChange={(event) =>
                  setConsent(event.target.checked)
                }
                className="mt-0.5 h-4 w-4 shrink-0 accent-primary"
              />

              <span className="text-sm text-foreground">
                I consent to the supplied information
                being processed by AI to generate my draft.
              </span>
            </label>
          </section>
        </fieldset>

        {remaining === 0 && (
          <div className="flex items-start gap-3 rounded-xl border border-border bg-surface-secondary p-4">
            <AlertCircle className="h-5 w-5 shrink-0 text-warning" />

            <p className="text-sm text-muted">
              Your last reported AI quota was exhausted.
              You can retry after the daily quota resets.
              The server will verify your current allowance.
            </p>
          </div>
        )}

        <div className="flex flex-wrap gap-3">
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
              <>
                <LoaderCircle className="h-4 w-4 animate-spin" />
                Generating draft...
              </>
            ) : (
              <>
                <Sparkles className="h-4 w-4" />
                {result ? "Regenerate draft" : "Generate draft"}
              </>
            )}
          </button>

          {loading ? (
            <button
              type="button"
              onClick={cancelGeneration}
              className={secondaryButton}
            >
              <Square className="h-4 w-4" />
              Stop generation
            </button>
          ) : (
            <button
              type="button"
              onClick={resetForm}
              className={secondaryButton}
            >
              <RotateCcw className="h-4 w-4" />
              Reset
            </button>
          )}
        </div>

        {error && (
          <div
            role="alert"
            className="flex items-start gap-3 rounded-xl border border-danger/30 bg-danger/5 p-4 text-sm text-danger"
          >
            <AlertCircle className="h-5 w-5 shrink-0" />
            {error}
          </div>
        )}

        {status && (
          <p
            role="status"
            className="text-sm text-muted"
          >
            {status}
          </p>
        )}
      </form>

      {result && (
        <section className={panelClass}>
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <h2 className="text-xl font-semibold text-foreground">
                Your generated draft
              </h2>

              <p className="mt-1 text-sm text-muted">
                {resultType} · {wordCount} words
                {isEdited ? " · Edited" : ""}
              </p>
            </div>

            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={restoreDraft}
                disabled={loading || !isEdited}
                className={secondaryButton}
              >
                <RotateCcw className="h-4 w-4" />
                Restore original
              </button>

              <button
                type="button"
                onClick={copyDraft}
                disabled={!content.trim()}
                className={primaryButton}
              >
                {copyStatus === "copied" ? (
                  <Check className="h-4 w-4" />
                ) : (
                  <Copy className="h-4 w-4" />
                )}

                {copyStatus === "copied"
                  ? "Copied"
                  : "Copy draft"}
              </button>
            </div>
          </div>

          {result.subject !== null && (
            <label className="block space-y-2">
              <span className="text-sm font-medium text-foreground">
                Email subject
              </span>

              <input
                disabled={loading}
                maxLength={WRITING_LIMITS.maxSubjectLength}
                value={subject}
                onChange={(event) => {
                  setSubject(event.target.value);
                  copyRequestRef.current += 1;
                  setCopyStatus("idle");
                }}
                className={controlClass}
              />
            </label>
          )}

          <label className="block space-y-2">
            <span className="text-sm font-medium text-foreground">
              Editable draft
            </span>

            <textarea
              disabled={loading}
              rows={18}
              maxLength={WRITING_LIMITS.maxContentLength}
              value={content}
              onChange={(event) => {
                setContent(event.target.value);
                copyRequestRef.current += 1;
                setCopyStatus("idle");
              }}
              className={`${controlClass} resize-y leading-relaxed`}
            />

            <span className="block text-right text-xs text-muted">
              {content.length.toLocaleString()} /{" "}
              {WRITING_LIMITS.maxContentLength.toLocaleString()} characters
            </span>
          </label>

          {copyStatus === "copied" && (
            <p role="status" className="text-sm text-success">
              Draft copied to clipboard.
            </p>
          )}

          {copyStatus === "error" && (
            <p role="alert" className="text-sm text-danger">
              Unable to copy automatically.
              Select and copy the text manually.
            </p>
          )}

          <div className="grid gap-4 md:grid-cols-2">
            <section className="space-y-3 rounded-xl border border-border bg-surface-secondary p-4">
              <h3 className="flex items-center gap-2 text-sm font-semibold text-foreground">
                <Lightbulb className="h-4 w-4 text-primary" />
                Personalisation suggestions
              </h3>

              {result.suggestions.length ? (
                <ul className="list-disc space-y-2 pl-5 text-sm leading-relaxed text-muted">
                  {result.suggestions.map((item, index) => (
                    <li key={index}>{item}</li>
                  ))}
                </ul>
              ) : (
                <p className="text-sm text-muted">
                  No additional suggestions provided.
                </p>
              )}
            </section>

            <section className="space-y-3 rounded-xl border border-border bg-surface-secondary p-4">
              <h3 className="flex items-center gap-2 text-sm font-semibold text-foreground">
                <AlertCircle className="h-4 w-4 text-warning" />
                Missing information
              </h3>

              {result.missingInformation.length ? (
                <ul className="list-disc space-y-2 pl-5 text-sm leading-relaxed text-muted">
                  {result.missingInformation.map((item, index) => (
                    <li key={index}>{item}</li>
                  ))}
                </ul>
              ) : (
                <p className="text-sm text-muted">
                  No missing information identified by AI.
                </p>
              )}
            </section>
          </div>

          <p className="rounded-xl border border-border bg-surface-secondary p-4 text-xs leading-relaxed text-muted">
            AI-generated drafts may contain inaccuracies.
            Verify all claims, replace placeholders and review
            the content before sending. Suggestions relate to
            the original generated draft. Copy your work before
            leaving this page, as drafts are not permanently saved.
          </p>
        </section>
      )}
    </div>
  );
}
