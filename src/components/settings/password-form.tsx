"use client";

import { useRef, useState, type FormEvent } from "react";

import {
  Eye,
  EyeOff,
  Lock,
  LoaderCircle,
  CheckCircle2,
  AlertCircle,
} from "lucide-react";

import { updatePassword } from "@/app/settings/actions";
import { passwordSchema } from "@/lib/validations/password";

type PasswordField = "currentPassword" | "newPassword" | "confirmPassword";

const initialPasswords = {
  currentPassword: "",
  newPassword: "",
  confirmPassword: "",
};

const initialVisibility = {
  currentPassword: false,
  newPassword: false,
  confirmPassword: false,
};

const passwordFields = [
  {
    name: "currentPassword",
    label: "Current password",
    placeholder: "Enter current password",
    autoComplete: "current-password",
  },
  {
    name: "newPassword",
    label: "New password",
    placeholder: "Enter new password",
    autoComplete: "new-password",
  },
  {
    name: "confirmPassword",
    label: "Confirm new password",
    placeholder: "Confirm new password",
    autoComplete: "new-password",
  },
] as const;

export function PasswordForm() {
  const submittingRef = useRef(false);

  const [passwords, setPasswords] = useState(initialPasswords);

  const [visibility, setVisibility] = useState(initialVisibility);

  const [isSaving, setIsSaving] = useState(false);
  const [success, setSuccess] = useState("");
  const [error, setError] = useState("");

  const [fieldErrors, setFieldErrors] = useState<Record<string, string[]>>({});

  const hasInput = Object.values(passwords).some((value) => value.length > 0);

  const allFieldsFilled = Object.values(passwords).every(
    (value) => value.length > 0,
  );

  const validLength =
    passwords.newPassword.length >= 8 &&
    new TextEncoder().encode(passwords.newPassword).length <= 72;

  const passwordsMatch =
    passwords.newPassword.length > 0 &&
    passwords.newPassword === passwords.confirmPassword;

  const differentPassword =
    passwords.currentPassword.length > 0 &&
    passwords.newPassword.length > 0 &&
    passwords.currentPassword !== passwords.newPassword;

  function toggleVisibility(field: PasswordField) {
    setVisibility((previous) => ({
      ...previous,
      [field]: !previous[field],
    }));
  }

  function resetForm() {
    setPasswords(initialPasswords);
    setVisibility(initialVisibility);
    setFieldErrors({});
  }

  function handleCancel() {
    resetForm();
    setSuccess("");
    setError("");
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (submittingRef.current) return;

    setSuccess("");
    setError("");
    setFieldErrors({});

    const validation = passwordSchema.safeParse(passwords);

    if (!validation.success) {
      const errors: Record<string, string[]> = {};

      for (const issue of validation.error.issues) {
        const field = String(issue.path[0] ?? "form");

        if (!errors[field]) {
          errors[field] = [];
        }

        errors[field].push(issue.message);
      }

      setFieldErrors(errors);
      return;
    }

    const formData = new FormData();

    formData.set("currentPassword", validation.data.currentPassword);

    formData.set("newPassword", validation.data.newPassword);

    formData.set("confirmPassword", validation.data.confirmPassword);

    submittingRef.current = true;
    setIsSaving(true);
    setVisibility(initialVisibility);

    try {
      const result = await updatePassword(formData);

      if (!result.success) {
        setError(result.message);
        setFieldErrors(result.fieldErrors ?? {});
        return;
      }

      resetForm();
      setSuccess(result.message);
    } catch {
      setError("Unable to update your password. Please try again.");
    } finally {
      submittingRef.current = false;
      setIsSaving(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="mt-6 border-t border-border pt-6">
      <fieldset disabled={isSaving} className="space-y-5">
        {passwordFields.map((field) => {
          const fieldError = fieldErrors[field.name]?.[0];

          return (
            <div key={field.name}>
              <label
                htmlFor={field.name}
                className="mb-2 block text-sm font-medium text-foreground"
              >
                {field.label}
              </label>

              <div className="relative">
                <input
                  id={field.name}
                  name={field.name}
                  type={visibility[field.name] ? "text" : "password"}
                  autoComplete={field.autoComplete}
                  required
                  maxLength={field.name === "currentPassword" ? 1024 : 72}
                  value={passwords[field.name]}
                  placeholder={field.placeholder}
                  aria-invalid={Boolean(fieldError)}
                  aria-describedby={
                    fieldError ? `${field.name}-error` : undefined
                  }
                  onChange={(event) => {
                    setPasswords((previous) => ({
                      ...previous,
                      [field.name]: event.target.value,
                    }));

                    setFieldErrors({});
                    setError("");
                    setSuccess("");
                  }}
                  className={`w-full rounded-xl border bg-background py-3 pl-4 pr-12 text-sm text-foreground outline-none transition-colors placeholder:text-muted focus:border-primary ${
                    fieldError ? "border-red-500" : "border-border"
                  }`}
                />

                <button
                  type="button"
                  onClick={() => toggleVisibility(field.name)}
                  aria-label={`${
                    visibility[field.name] ? "Hide" : "Show"
                  } ${field.label.toLowerCase()}`}
                  className="absolute right-3 top-1/2 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-lg text-muted transition-colors hover:bg-surface-secondary hover:text-foreground"
                >
                  {visibility[field.name] ? (
                    <EyeOff size={18} />
                  ) : (
                    <Eye size={18} />
                  )}
                </button>
              </div>

              {fieldError && (
                <p
                  id={`${field.name}-error`}
                  role="alert"
                  className="mt-2 text-xs text-red-600 dark:text-red-400"
                >
                  {fieldError}
                </p>
              )}
            </div>
          );
        })}

        {/* Password requirements */}
        <div className="space-y-3 rounded-xl border border-border bg-surface-secondary p-4">
          <p className="text-sm font-semibold text-foreground">
            Password requirements
          </p>

          <PasswordRequirement
            met={validLength}
            label="At least 8 characters and no more than 72 UTF-8 bytes"
          />

          <PasswordRequirement
            met={differentPassword}
            label="Different from your current password"
          />

          <PasswordRequirement
            met={passwordsMatch}
            label="Both new passwords must match"
          />

          <p className="text-xs leading-5 text-muted">
            Choose a strong, unique password that you do not use for other
            accounts.
          </p>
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
            disabled={!hasInput || isSaving}
            className="flex h-11 items-center justify-center rounded-xl border border-border bg-surface px-5 text-sm font-medium text-foreground transition-colors hover:bg-surface-secondary disabled:cursor-not-allowed disabled:opacity-50"
          >
            Cancel
          </button>

          <button
            type="submit"
            disabled={!allFieldsFilled || isSaving}
            className="flex h-11 items-center justify-center gap-2 rounded-xl bg-primary px-5 text-sm font-semibold text-primary-foreground transition-colors hover:bg-primary-hover disabled:cursor-not-allowed disabled:opacity-50"
          >
            {isSaving ? (
              <LoaderCircle size={17} className="animate-spin" />
            ) : (
              <Lock size={17} />
            )}

            {isSaving ? "Updating password..." : "Update password"}
          </button>
        </div>
      </fieldset>
    </form>
  );
}

function PasswordRequirement({ met, label }: { met: boolean; label: string }) {
  return (
    <div
      className={`flex items-center gap-2 text-xs ${
        met ? "text-green-600 dark:text-green-400" : "text-muted"
      }`}
    >
      <CheckCircle2 size={15} aria-hidden="true" className="shrink-0" />

      <span className="sr-only">
        {met ? "Requirement met: " : "Requirement not met: "}
      </span>

      <span>{label}</span>
    </div>
  );
}
