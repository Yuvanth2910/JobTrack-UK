"use client";

import { useId, useRef, useState } from "react";
import { useRouter } from "next/navigation";

import { Trash2, LoaderCircle, AlertCircle } from "lucide-react";

import { deleteApplication } from "@/app/applications/actions";

type DeleteApplicationButtonProps = {
  applicationId: string;
  companyName: string;
  variant?: "default" | "icon";
};

export function DeleteApplicationButton({
  applicationId,
  companyName,
  variant = "default",
}: DeleteApplicationButtonProps) {
  const router = useRouter();

  const dialogId = useId();
  const titleId = `${dialogId}-title`;
  const descriptionId = `${dialogId}-description`;

  const dialogRef = useRef<HTMLDialogElement>(null);
  const submittingRef = useRef(false);

  const [isDeleting, setIsDeleting] = useState(false);
  const [error, setError] = useState("");

  const isIcon = variant === "icon";

  function openDialog() {
    setError("");
    dialogRef.current?.showModal();
  }

  function closeDialog() {
    if (submittingRef.current) return;

    dialogRef.current?.close();
    setError("");
  }

  async function handleDelete() {
    if (submittingRef.current) return;

    submittingRef.current = true;
    setIsDeleting(true);
    setError("");

    try {
      const result = await deleteApplication(applicationId);

      if (!result.success) {
        setError(result.message);
        return;
      }

      dialogRef.current?.close();

      if (isIcon) {
        router.refresh();
      } else {
        router.replace("/applications");
        router.refresh();
      }
    } catch {
      setError("Something went wrong. Please try again.");
    } finally {
      submittingRef.current = false;
      setIsDeleting(false);
    }
  }

  return (
    <>
      {/* Delete trigger */}
      <button
        type="button"
        onClick={openDialog}
        disabled={isDeleting}
        title="Delete application"
        aria-label={`Delete application for ${companyName}`}
        className={
          isIcon
            ? "inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-border text-red-600 transition-colors hover:border-red-200 hover:bg-red-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red-500 disabled:opacity-50 dark:text-red-400 dark:hover:border-red-900 dark:hover:bg-red-950/40"
            : "inline-flex h-10 items-center justify-center gap-2 rounded-xl border border-red-200 px-4 text-sm font-semibold text-red-600 transition-colors hover:bg-red-50 disabled:opacity-50 dark:border-red-900 dark:text-red-400 dark:hover:bg-red-950/40"
        }
      >
        <Trash2 size={16} aria-hidden="true" />

        {!isIcon && <span>Delete</span>}
      </button>

      {/* Confirmation dialog */}
      <dialog
        ref={dialogRef}
        aria-labelledby={titleId}
        aria-describedby={descriptionId}
        onCancel={(event) => {
          if (submittingRef.current) {
            event.preventDefault();
          }
        }}
        className="fixed inset-0 m-auto w-[calc(100%-2rem)] max-w-md rounded-2xl border border-border bg-surface p-6 text-foreground shadow-2xl backdrop:bg-black/50 backdrop:backdrop-blur-sm"
      >
        <div className="space-y-5">
          {/* Warning icon */}
          <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-red-50 text-red-600 dark:bg-red-950/50 dark:text-red-400">
            <Trash2 size={24} aria-hidden="true" />
          </div>

          {/* Confirmation message */}
          <div>
            <h2 id={titleId} className="text-xl font-bold tracking-tight">
              Delete application?
            </h2>

            <p id={descriptionId} className="mt-3 text-sm leading-6 text-muted">
              Are you sure you want to delete your application for{" "}
              <strong className="break-words text-foreground">
                {companyName}
              </strong>
              ? This action is permanent and cannot be undone.
            </p>
          </div>

          {/* Error message */}
          {error && (
            <div
              role="alert"
              className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700 dark:border-red-900 dark:bg-red-950/40 dark:text-red-400"
            >
              <AlertCircle size={18} className="shrink-0" aria-hidden="true" />

              <p>{error}</p>
            </div>
          )}

          {/* Dialog actions */}
          <div className="flex flex-col-reverse gap-3 border-t border-border pt-5 sm:flex-row sm:justify-end">
            <button
              type="button"
              autoFocus
              disabled={isDeleting}
              onClick={closeDialog}
              className="flex h-11 items-center justify-center rounded-xl border border-border px-5 text-sm font-semibold text-foreground transition-colors hover:bg-surface-secondary disabled:opacity-50"
            >
              Cancel
            </button>

            <button
              type="button"
              disabled={isDeleting}
              onClick={handleDelete}
              className="flex h-11 items-center justify-center gap-2 rounded-xl bg-red-600 px-5 text-sm font-semibold text-white transition-colors hover:bg-red-700 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {isDeleting ? (
                <LoaderCircle
                  size={17}
                  className="animate-spin"
                  aria-hidden="true"
                />
              ) : (
                <Trash2 size={17} aria-hidden="true" />
              )}

              {isDeleting ? "Deleting..." : "Delete application"}
            </button>
          </div>
        </div>
      </dialog>
    </>
  );
}
