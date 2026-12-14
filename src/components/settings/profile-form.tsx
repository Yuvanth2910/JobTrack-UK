"use client";

import { useRef, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";

import {
  Save,
  LoaderCircle,
  CheckCircle2,
  AlertCircle,
  Lock,
} from "lucide-react";

import { updateProfile } from "@/app/settings/actions";
import { profileSchema } from "@/lib/validations/profile";

import type { UserProfile } from "@/lib/types/profile";

interface ProfileFormProps {
  profile: UserProfile;
}

export function ProfileForm({ profile }: ProfileFormProps) {
  const router = useRouter();
  const submittingRef = useRef(false);

  const [fullName, setFullName] = useState(profile.fullName);
  const [savedName, setSavedName] = useState(profile.fullName);

  const [isSaving, setIsSaving] = useState(false);
  const [success, setSuccess] = useState("");
  const [error, setError] = useState("");
  const [fieldError, setFieldError] = useState("");

  const hasChanges = fullName.trim() !== savedName;

  function handleCancel() {
    setFullName(savedName);
    setSuccess("");
    setError("");
    setFieldError("");
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (submittingRef.current || !hasChanges) return;

    setSuccess("");
    setError("");
    setFieldError("");

    const validation = profileSchema.safeParse({
      fullName,
    });

    if (!validation.success) {
      setFieldError(
        validation.error.issues[0]?.message || "Please enter a valid name.",
      );

      return;
    }

    const formData = new FormData();

    formData.set("fullName", validation.data.fullName);

    submittingRef.current = true;
    setIsSaving(true);

    try {
      const result = await updateProfile(formData);

      if (!result.success) {
        setError(result.message);

        setFieldError(result.fieldErrors?.fullName?.[0] || "");

        return;
      }

      const updatedName = result.fullName || validation.data.fullName;

      setFullName(updatedName);
      setSavedName(updatedName);
      setSuccess(result.message);

      router.refresh();
    } catch {
      setError("Unable to update your profile. Please try again.");
    } finally {
      submittingRef.current = false;
      setIsSaving(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="mt-6 border-t border-border pt-6">
      <fieldset disabled={isSaving} className="space-y-6">
        <div className="grid gap-5 sm:grid-cols-2">
          {/* Full name */}
          <div>
            <label
              htmlFor="fullName"
              className="mb-2 block text-sm font-medium text-foreground"
            >
              Full name
            </label>

            <input
              id="fullName"
              name="fullName"
              type="text"
              autoComplete="name"
              required
              minLength={2}
              maxLength={100}
              value={fullName}
              aria-invalid={Boolean(fieldError)}
              aria-describedby={fieldError ? "full-name-error" : undefined}
              onChange={(event) => {
                setFullName(event.target.value);
                setFieldError("");
                setSuccess("");
                setError("");
              }}
              placeholder="Enter your full name"
              className={`w-full rounded-xl border bg-background px-4 py-3 text-sm text-foreground outline-none transition-colors placeholder:text-muted focus:border-primary ${
                fieldError ? "border-red-500" : "border-border"
              }`}
            />

            {fieldError && (
              <p
                id="full-name-error"
                role="alert"
                className="mt-2 text-xs text-red-600 dark:text-red-400"
              >
                {fieldError}
              </p>
            )}

            <p className="mt-2 text-xs text-muted">
              This name appears throughout your workspace.
            </p>
          </div>

          {/* Read-only email */}
          <div>
            <label
              htmlFor="profileEmail"
              className="mb-2 block text-sm font-medium text-foreground"
            >
              Email address
            </label>

            <div className="relative">
              <input
                id="profileEmail"
                type="email"
                value={profile.email}
                readOnly
                className="w-full cursor-default rounded-xl border border-border bg-surface-secondary py-3 pl-4 pr-10 text-sm text-muted outline-none"
              />

              <Lock
                size={16}
                aria-hidden="true"
                className="absolute right-4 top-1/2 -translate-y-1/2 text-muted"
              />
            </div>

            <p className="mt-2 text-xs text-muted">
              Your registered email is currently read-only.
            </p>
          </div>
        </div>

        {/* Success message */}
        {success && (
          <div
            role="status"
            className="flex items-start gap-3 rounded-xl border border-green-200 bg-green-50 p-4 text-sm text-green-700 dark:border-green-500/20 dark:bg-green-500/10 dark:text-green-400"
          >
            <CheckCircle2 size={19} className="shrink-0" />

            <p>{success}</p>
          </div>
        )}

        {/* Error message */}
        {error && (
          <div
            role="alert"
            className="flex items-start gap-3 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700 dark:border-red-500/20 dark:bg-red-500/10 dark:text-red-400"
          >
            <AlertCircle size={19} className="shrink-0" />

            <p>{error}</p>
          </div>
        )}

        {/* Form actions */}
        <div className="flex flex-wrap items-center justify-end gap-3 border-t border-border pt-5">
          <button
            type="button"
            onClick={handleCancel}
            disabled={!hasChanges || isSaving}
            className="flex h-11 items-center justify-center rounded-xl border border-border bg-surface px-5 text-sm font-medium text-foreground transition-colors hover:bg-surface-secondary disabled:cursor-not-allowed disabled:opacity-50"
          >
            Cancel
          </button>

          <button
            type="submit"
            disabled={!hasChanges || isSaving}
            className="flex h-11 items-center justify-center gap-2 rounded-xl bg-primary px-5 text-sm font-semibold text-primary-foreground transition-colors hover:bg-primary-hover disabled:cursor-not-allowed disabled:opacity-50"
          >
            {isSaving ? (
              <LoaderCircle size={17} className="animate-spin" />
            ) : (
              <Save size={17} />
            )}

            {isSaving ? "Saving changes..." : "Save changes"}
          </button>
        </div>
      </fieldset>
    </form>
  );
}
