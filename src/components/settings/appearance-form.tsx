"use client";

import { useSyncExternalStore } from "react";
import { useTheme } from "next-themes";

import { Sun, Moon, Monitor, CheckCircle2 } from "lucide-react";

const themeOptions = [
  {
    value: "light",
    label: "Light",
    description: "Always use light mode.",
    icon: Sun,
  },
  {
    value: "dark",
    label: "Dark",
    description: "Always use dark mode.",
    icon: Moon,
  },
  {
    value: "system",
    label: "System",
    description: "Follow your device appearance.",
    icon: Monitor,
  },
] as const;

type ThemeMode = (typeof themeOptions)[number]["value"];

const subscribe = () => () => {};

function ThemePreview({ mode }: { mode: ThemeMode }) {
  const isDark = mode === "dark";

  return (
    <div
      aria-hidden="true"
      className={`overflow-hidden rounded-lg border p-2 ${
        isDark
          ? "border-slate-700 bg-slate-950"
          : "border-slate-200 bg-slate-100"
      }`}
    >
      <div
        className={`flex h-24 overflow-hidden rounded-md border ${
          isDark ? "border-slate-700 bg-slate-900" : "border-slate-200 bg-white"
        }`}
      >
        {/* Sidebar preview */}
        <div
          className={`w-1/4 space-y-2 border-r p-2 ${
            isDark
              ? "border-slate-700 bg-slate-900"
              : "border-slate-200 bg-slate-50"
          }`}
        >
          <div className="h-2 w-full rounded bg-blue-500" />

          {[1, 2, 3].map((item) => (
            <div
              key={item}
              className={`h-1.5 rounded ${
                isDark ? "bg-slate-700" : "bg-slate-200"
              }`}
            />
          ))}
        </div>

        {/* Dashboard preview */}
        <div className="flex-1 space-y-2 p-2">
          <div
            className={`h-2 w-1/2 rounded ${
              isDark ? "bg-slate-600" : "bg-slate-300"
            }`}
          />

          <div className="grid grid-cols-2 gap-1.5">
            {[1, 2].map((item) => (
              <div
                key={item}
                className={`h-6 rounded border ${
                  isDark
                    ? "border-slate-700 bg-slate-800"
                    : "border-slate-200 bg-slate-50"
                }`}
              />
            ))}
          </div>

          <div
            className={`h-8 space-y-1.5 rounded border p-1.5 ${
              isDark
                ? "border-slate-700 bg-slate-800"
                : "border-slate-200 bg-slate-50"
            }`}
          >
            <div className="h-1.5 w-3/4 rounded bg-blue-500" />

            <div className="h-1.5 w-1/2 rounded bg-blue-400" />
          </div>
        </div>
      </div>
    </div>
  );
}

export function AppearanceForm() {
  const { theme, systemTheme, setTheme } = useTheme();

  const mounted = useSyncExternalStore(
    subscribe,
    () => true,
    () => false,
  );

  if (!mounted) {
    return (
      <div
        aria-busy="true"
        aria-label="Loading appearance preferences"
        className="mt-6 grid gap-4 border-t border-border pt-6 sm:grid-cols-3"
      >
        {[1, 2, 3].map((item) => (
          <div
            key={item}
            className="h-44 rounded-xl border border-border bg-surface-secondary motion-safe:animate-pulse"
          />
        ))}
      </div>
    );
  }

  const selectedTheme = theme ?? "light";

  return (
    <div className="mt-6 border-t border-border pt-6">
      <fieldset>
        <legend className="text-sm font-semibold text-foreground">
          Theme preference
        </legend>

        <p className="mt-1 text-sm text-muted">
          Choose how JobTrack UK looks on your device.
        </p>

        <div className="mt-5 grid gap-4 sm:grid-cols-3">
          {themeOptions.map((option) => {
            const Icon = option.icon;
            const isSelected = selectedTheme === option.value;

            const previewMode =
              option.value === "system"
                ? systemTheme === "dark"
                  ? "dark"
                  : "light"
                : option.value;

            return (
              <label
                key={option.value}
                className={`relative cursor-pointer rounded-xl border-2 p-3 transition-colors focus-within:ring-2 focus-within:ring-primary focus-within:ring-offset-2 focus-within:ring-offset-surface ${
                  isSelected
                    ? "border-primary bg-primary/5"
                    : "border-border bg-surface hover:border-primary/50"
                }`}
              >
                <input
                  type="radio"
                  name="appearance-theme"
                  value={option.value}
                  checked={isSelected}
                  onChange={() => setTheme(option.value)}
                  className="sr-only"
                />

                <ThemePreview mode={previewMode} />

                <div className="mt-3 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Icon
                      size={17}
                      className={isSelected ? "text-primary" : "text-muted"}
                    />

                    <span className="text-sm font-semibold text-foreground">
                      {option.label}
                    </span>
                  </div>

                  {isSelected && (
                    <CheckCircle2
                      size={18}
                      className="shrink-0 text-primary"
                      aria-hidden="true"
                    />
                  )}
                </div>

                <p className="mt-2 text-xs leading-5 text-muted">
                  {option.description}
                </p>
              </label>
            );
          })}
        </div>
      </fieldset>

      <div className="mt-5 flex items-start gap-2 rounded-xl border border-border bg-surface-secondary p-4">
        <CheckCircle2 size={17} className="mt-0.5 shrink-0 text-success" />

        <div>
          <p className="text-sm font-medium text-foreground">
            Preferences are saved automatically
          </p>

          <p className="mt-1 text-xs leading-5 text-muted">
            Your selected appearance will be remembered on this browser.
          </p>
        </div>
      </div>
    </div>
  );
}
