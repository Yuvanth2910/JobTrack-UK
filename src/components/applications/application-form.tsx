"use client";

import { useRef, useState, useSyncExternalStore } from "react";
import type { FormEvent } from "react";

import Link from "next/link";
import { useRouter } from "next/navigation";

import {
  ArrowLeft,
  BriefcaseBusiness,
  Pencil,
  Save,
  LoaderCircle,
  CheckCircle2,
  AlertCircle,
} from "lucide-react";

import {
  createApplication,
  updateApplication,
} from "@/app/applications/actions";

import {
  APPLICATION_STATUSES,
  EMPLOYMENT_TYPES,
} from "@/lib/validations/application";

import type { Application } from "@/lib/types/application";

type ApplicationFormProps =
  | {
      mode: "create";
      application?: never;
    }
  | {
      mode: "edit";
      application: Application;
    };

const inputClass =
  "mt-2 w-full rounded-xl border border-border bg-background px-4 py-3 text-sm text-foreground outline-none transition-colors placeholder:text-muted focus:border-primary focus:ring-2 focus:ring-primary/10";

const labelClass = "block text-sm font-medium text-foreground";

function getLocalDate() {
  const today = new Date();

  return [
    today.getFullYear(),
    String(today.getMonth() + 1).padStart(2, "0"),
    String(today.getDate()).padStart(2, "0"),
  ].join("-");
}

const subscribeToDate = () => () => {};

export function ApplicationForm({ mode, application }: ApplicationFormProps) {
  const router = useRouter();

  const isEdit = mode === "edit";

  const backHref = application ? `/applications/${application.id}` : "/";

  const localDate = useSyncExternalStore(
    subscribeToDate,
    getLocalDate,
    () => "",
  );

  const [applicationDate, setApplicationDate] = useState<string | null>(
    application?.application_date ?? null,
  );

  const displayedApplicationDate = applicationDate ?? localDate;

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [success, setSuccess] = useState("");
  const [error, setError] = useState("");

  const [fieldErrors, setFieldErrors] = useState<Record<string, string[]>>({});

  const submittingRef = useRef(false);

  function clearFieldError(field: string) {
    setFieldErrors((previous) => {
      const updated = { ...previous };

      delete updated[field];

      return updated;
    });
  }

  function renderFieldError(field: string) {
    const errors = fieldErrors[field];

    if (!errors?.length) return null;

    return (
      <p
        id={`${field}-error`}
        className="mt-2 text-xs text-red-600 dark:text-red-400"
        role="alert"
      >
        {errors[0]}
      </p>
    );
  }

  function getFieldProps(field: string) {
    const hasError = Boolean(fieldErrors[field]?.length);

    return {
      "aria-invalid": hasError,
      "aria-describedby": hasError ? `${field}-error` : undefined,
      className: `${inputClass} ${
        hasError ? "border-red-500 focus:border-red-500" : ""
      }`,
    };
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (submittingRef.current) return;

    const form = event.currentTarget;
    const formData = new FormData(form);

    submittingRef.current = true;

    setIsSubmitting(true);
    setSuccess("");
    setError("");
    setFieldErrors({});

    try {
      const result =
        mode === "edit"
          ? await updateApplication(application.id, formData)
          : await createApplication(formData);

      if (!result.success) {
        setError(result.message);
        setFieldErrors(result.fieldErrors ?? {});
        return;
      }

      if (mode === "create") {
        form.reset();
        setApplicationDate(getLocalDate());
      }

      setSuccess(result.message);

      router.refresh();
    } catch {
      setError(
        "Something went wrong. Please check your connection and try again.",
      );
    } finally {
      submittingRef.current = false;
      setIsSubmitting(false);
    }
  }

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <Link
        href={backHref}
        className="inline-flex items-center gap-2 text-sm font-medium text-muted hover:text-primary"
      >
        <ArrowLeft size={17} />

        {isEdit ? "Back to application" : "Back to dashboard"}
      </Link>

      {/* Page heading */}
      <div>
        <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-xl bg-blue-50 text-primary dark:bg-blue-500/10">
          {isEdit ? <Pencil size={23} /> : <BriefcaseBusiness size={23} />}
        </div>

        <h1 className="text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
          {isEdit ? "Edit application" : "Add new application"}
        </h1>

        <p className="mt-2 text-sm text-muted">
          {isEdit
            ? "Update your job application information."
            : "Record a new job opportunity and keep your job search organised."}
        </p>
      </div>

      {/* Success message */}
      {success && (
        <div
          role="status"
          className="flex items-start gap-3 rounded-xl border border-green-200 bg-green-50 p-4 text-sm text-green-800 dark:border-green-900 dark:bg-green-950/40 dark:text-green-300"
        >
          <CheckCircle2 size={20} className="shrink-0" />

          <div>
            <p className="font-semibold">{success}</p>

            <p className="mt-1">
              {isEdit
                ? "Your changes have been saved successfully."
                : "Your application has been saved. You can add another application or return to the dashboard."}
            </p>

            <Link
              href={backHref}
              className="mt-2 inline-block font-semibold underline"
            >
              {isEdit ? "View updated application" : "Return to dashboard"}
            </Link>
          </div>
        </div>
      )}

      {/* Error message */}
      {error && (
        <div
          role="alert"
          className="flex items-start gap-3 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800 dark:border-red-900 dark:bg-red-950/40 dark:text-red-300"
        >
          <AlertCircle size={20} className="shrink-0" />

          <p>{error}</p>
        </div>
      )}

      <form
        onSubmit={handleSubmit}
        onChange={(event) => {
          setSuccess("");

          const target = event.target;

          if (
            target instanceof HTMLInputElement ||
            target instanceof HTMLSelectElement ||
            target instanceof HTMLTextAreaElement
          ) {
            if (target.name) {
              clearFieldError(target.name);
            }
          }
        }}
        aria-busy={isSubmitting}
        className="rounded-2xl border border-border bg-surface p-5 shadow-sm sm:p-8"
      >
        <fieldset
          disabled={isSubmitting}
          className="min-w-0 space-y-6 disabled:opacity-70"
        >
          {/* Job information */}
          <section className="space-y-5">
            <div>
              <h2 className="font-semibold text-foreground">Job information</h2>

              <p className="mt-1 text-xs text-muted">
                Enter the basic details of the opportunity.
              </p>
            </div>

            <div className="grid gap-5 sm:grid-cols-2">
              <div>
                <label htmlFor="company" className={labelClass}>
                  Company name *
                </label>

                <input
                  id="company"
                  name="company"
                  type="text"
                  placeholder="e.g. Microsoft"
                  defaultValue={application?.company_name ?? ""}
                  required
                  maxLength={150}
                  {...getFieldProps("company")}
                />

                {renderFieldError("company")}
              </div>

              <div>
                <label htmlFor="jobTitle" className={labelClass}>
                  Job title *
                </label>

                <input
                  id="jobTitle"
                  name="jobTitle"
                  type="text"
                  placeholder="e.g. Junior Frontend Developer"
                  defaultValue={application?.job_title ?? ""}
                  required
                  maxLength={150}
                  {...getFieldProps("jobTitle")}
                />

                {renderFieldError("jobTitle")}
              </div>

              <div>
                <label htmlFor="location" className={labelClass}>
                  Location *
                </label>

                <input
                  id="location"
                  name="location"
                  type="text"
                  placeholder="e.g. London"
                  defaultValue={application?.location ?? ""}
                  required
                  maxLength={150}
                  {...getFieldProps("location")}
                />

                {renderFieldError("location")}
              </div>

              <div>
                <label htmlFor="jobType" className={labelClass}>
                  Employment type *
                </label>

                <select
                  id="jobType"
                  name="jobType"
                  required
                  defaultValue={application?.employment_type ?? ""}
                  {...getFieldProps("jobType")}
                >
                  <option value="" disabled>
                    Select employment type
                  </option>

                  {EMPLOYMENT_TYPES.map((type) => (
                    <option key={type} value={type}>
                      {type}
                    </option>
                  ))}
                </select>

                {renderFieldError("jobType")}
              </div>
            </div>
          </section>

          <div className="border-t border-border" />

          {/* Application details */}
          <section className="space-y-5">
            <div>
              <h2 className="font-semibold text-foreground">
                Application details
              </h2>

              <p className="mt-1 text-xs text-muted">
                Record when and how you applied.
              </p>
            </div>

            <div className="grid gap-5 sm:grid-cols-2">
              <div>
                <label htmlFor="applicationDate" className={labelClass}>
                  Application date *
                </label>

                <input
                  id="applicationDate"
                  name="applicationDate"
                  type="date"
                  required
                  value={displayedApplicationDate}
                  onChange={(event) => setApplicationDate(event.target.value)}
                  {...getFieldProps("applicationDate")}
                />

                {renderFieldError("applicationDate")}
              </div>

              <div>
                <label htmlFor="status" className={labelClass}>
                  Application status *
                </label>

                <select
                  id="status"
                  name="status"
                  required
                  defaultValue={application?.status ?? "Applied"}
                  {...getFieldProps("status")}
                >
                  {APPLICATION_STATUSES.map((status) => (
                    <option key={status} value={status}>
                      {status}
                    </option>
                  ))}
                </select>

                {renderFieldError("status")}
              </div>

              <div>
                <label htmlFor="salary" className={labelClass}>
                  Salary (optional)
                </label>

                <input
                  id="salary"
                  name="salary"
                  type="text"
                  placeholder="e.g. £28,000 per year"
                  defaultValue={application?.salary ?? ""}
                  maxLength={100}
                  {...getFieldProps("salary")}
                />

                {renderFieldError("salary")}
              </div>

              <div>
                <label htmlFor="jobUrl" className={labelClass}>
                  Job posting URL (optional)
                </label>

                <input
                  id="jobUrl"
                  name="jobUrl"
                  type="url"
                  placeholder="https://..."
                  defaultValue={application?.job_url ?? ""}
                  maxLength={2048}
                  {...getFieldProps("jobUrl")}
                />

                {renderFieldError("jobUrl")}
              </div>
            </div>
          </section>

          <div className="border-t border-border" />

          {/* Additional notes */}
          <section>
            <label htmlFor="notes" className={labelClass}>
              Additional notes (optional)
            </label>

            <textarea
              id="notes"
              name="notes"
              rows={4}
              maxLength={5000}
              placeholder="Add interview details, contact information or reminders..."
              defaultValue={application?.notes ?? ""}
              {...getFieldProps("notes")}
              className={`${getFieldProps("notes").className} resize-y`}
            />

            {renderFieldError("notes")}
          </section>

          {/* Form actions */}
          <div className="flex flex-col-reverse justify-end gap-3 border-t border-border pt-5 sm:flex-row">
            <Link
              href={backHref}
              aria-disabled={isSubmitting}
              tabIndex={isSubmitting ? -1 : 0}
              onClick={(event) => {
                if (isSubmitting) {
                  event.preventDefault();
                }
              }}
              className="flex h-11 items-center justify-center rounded-xl border border-border px-5 text-sm font-semibold text-foreground transition-colors hover:bg-surface-secondary"
            >
              Cancel
            </Link>

            <button
              type="submit"
              disabled={isSubmitting}
              className="flex h-11 items-center justify-center gap-2 rounded-xl bg-primary px-6 text-sm font-semibold text-primary-foreground transition-colors hover:bg-primary-hover disabled:cursor-not-allowed disabled:opacity-60"
            >
              {isSubmitting ? (
                <LoaderCircle size={17} className="animate-spin" />
              ) : (
                <Save size={17} />
              )}

              {isSubmitting
                ? isEdit
                  ? "Saving changes..."
                  : "Saving application..."
                : isEdit
                  ? "Save changes"
                  : "Submit application"}
            </button>
          </div>
        </fieldset>
      </form>
    </div>
  );
}
