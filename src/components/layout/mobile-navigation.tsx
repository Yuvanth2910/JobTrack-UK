"use client";

import { useEffect, useId, useRef, useState } from "react";
import { Menu } from "lucide-react";

import { Sidebar } from "./sidebar";

export function MobileNavigation() {
  const dialogId = useId();

  const dialogRef = useRef<HTMLDialogElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);

  const [isOpen, setIsOpen] = useState(false);

  function openNavigation() {
    const dialog = dialogRef.current;

    if (!dialog || dialog.open) return;

    dialog.showModal();
    setIsOpen(true);
  }

  function closeNavigation() {
    const dialog = dialogRef.current;

    if (dialog?.open) {
      dialog.close();
    }
  }

  function handleClose() {
    setIsOpen(false);

    if (!window.matchMedia("(min-width: 1024px)").matches) {
      triggerRef.current?.focus();
    }
  }

  useEffect(() => {
    if (!isOpen) return;

    const previousOverflow = document.body.style.overflow;

    document.body.style.overflow = "hidden";

    const desktopMedia = window.matchMedia("(min-width: 1024px)");

    function handleViewportChange(event: MediaQueryListEvent) {
      if (event.matches) {
        dialogRef.current?.close();
      }
    }

    desktopMedia.addEventListener("change", handleViewportChange);

    return () => {
      document.body.style.overflow = previousOverflow;

      desktopMedia.removeEventListener("change", handleViewportChange);
    };
  }, [isOpen]);

  return (
    <div className="shrink-0 lg:hidden">
      <button
        ref={triggerRef}
        type="button"
        aria-label="Open navigation"
        aria-haspopup="dialog"
        aria-expanded={isOpen}
        aria-controls={dialogId}
        onClick={openNavigation}
        className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-border bg-surface text-muted transition-colors hover:bg-surface-secondary hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
      >
        <Menu size={21} aria-hidden="true" />
      </button>

      <dialog
        ref={dialogRef}
        id={dialogId}
        aria-label="Navigation menu"
        onClose={handleClose}
        onClick={(event) => {
          if (event.target === event.currentTarget) {
            closeNavigation();
          }
        }}
        className="fixed inset-y-0 left-0 right-auto m-0 h-dvh max-h-none w-64 max-w-[85vw] overflow-hidden border-0 bg-surface p-0 text-foreground shadow-2xl backdrop:bg-black/50"
      >
        <div className="h-full w-full overflow-x-hidden overflow-y-auto">
          {isOpen && (
            <Sidebar
              mobile
              onNavigate={closeNavigation}
              onClose={closeNavigation}
            />
          )}
        </div>
      </dialog>
    </div>
  );
}
