"use client";

import { useRef, useState } from "react";

import {
  BookOpen,
  CalendarDays,
  CheckCircle2,
  Clock3,
  Copy,
  ExternalLink,
  GraduationCap,
  Lightbulb,
  Target,
  Code2,
  RotateCcw,
} from "lucide-react";

import type {
  RoadmapResult,
} from "@/lib/ai/learning-roadmap/schema";

type RoadmapResultsProps = {
  roadmap: RoadmapResult;
  weeklyHours: number;
};

const panelClass =
  "rounded-2xl border border-border bg-surface p-5 sm:p-6";

const secondaryButton =
  "inline-flex items-center justify-center gap-2 rounded-xl border border-control-border px-4 py-2 text-sm font-medium text-foreground transition-colors hover:bg-surface-secondary disabled:opacity-50";

function getPriorityClass(priority: string) {
  switch (priority) {
    case "High":
      return "bg-danger/10 text-danger";

    case "Medium":
      return "bg-warning/10 text-warning";

    default:
      return "bg-surface-secondary text-muted";
  }
}

export function RoadmapResults({
  roadmap,
  weeklyHours,
}: RoadmapResultsProps) {
  const [completed, setCompleted] =
    useState<Record<string, boolean>>({});

  const copyRequestRef = useRef(0);

  const [copyStatus, setCopyStatus] =
    useState("");

  const totalTasks = roadmap.weeks.reduce(
    (total, week) => total + week.tasks.length,
    0
  );

  const completedTasks = roadmap.weeks.reduce(
    (total, week) =>
      total +
      week.tasks.filter(
        (_, index) => completed[`${week.week}-${index}`]
      ).length,
    0
  );

  const progress = totalTasks
    ? Math.round((completedTasks / totalTasks) * 100)
    : 0;

  const plannedHours = roadmap.weeks.reduce(
    (total, week) =>
      total +
      week.tasks.reduce(
        (hours, task) => hours + task.estimatedHours,
        0
      ),
    0
  );

  function toggleTask(key: string) {
    setCompleted((previous) => ({
      ...previous,
      [key]: !previous[key],
    }));

    copyRequestRef.current += 1;
    setCopyStatus("");
  }

  function resetProgress() {
    if (
      completedTasks > 0 &&
      !window.confirm("Reset all learning progress?")
    ) {
      return;
    }

    setCompleted({});
    copyRequestRef.current += 1;
    setCopyStatus("");
  }

  async function copyRoadmap() {
    const lines = [
      roadmap.title,
      "",
      roadmap.summary,
      "",
      `Duration: ${roadmap.weeks.length} weeks`,
      `Weekly study budget: ${weeklyHours} hours`,
      `Planned study time: ${plannedHours} hours`,
      `Progress: ${completedTasks}/${totalTasks} tasks`,
      "",
      "EXISTING STRENGTHS",
      ...roadmap.existingStrengths.map(
        (item) => `- ${item}`
      ),
      "",
      "SKILL GAPS",
      ...roadmap.skillGaps.map(
        (gap) =>
          `- ${gap.skill} | ${gap.priority} priority | Target: ${gap.targetLevel}\n  ${gap.reason}`
      ),
      "",
      "WEEKLY LEARNING PLAN",
    ];

    for (const week of roadmap.weeks) {
      lines.push(
        "",
        `Week ${week.week}: ${week.title}`,
        week.objective,
        "",
        "Topics:",
        ...week.topics.map((topic) => `- ${topic}`),
        "",
        "Tasks:"
      );

      week.tasks.forEach((task, index) => {
        const done = completed[`${week.week}-${index}`];

        lines.push(
          `[${done ? "x" : " "}] ${task.title} (${task.estimatedHours} hours)`,
          task.description
        );
      });

      lines.push("", "Resources:");

      week.resources.forEach((resource) => {
        lines.push(
          `- ${resource.title} — ${resource.provider}`,
          `  Search: ${resource.searchQuery}`
        );
      });

      lines.push("", `Milestone: ${week.milestone}`);
    }

    lines.push("", "PORTFOLIO PROJECTS");

    roadmap.projects.forEach((project) => {
      lines.push(
        "",
        project.title,
        project.description,
        `Skills: ${project.skills.join(", ")}`,
        "Deliverables:",
        ...project.deliverables.map(
          (item) => `- ${item}`
        )
      );
    });

    lines.push(
      "",
      "STUDY TIPS",
      ...roadmap.studyTips.map((item) => `- ${item}`),
      "",
      "NEXT STEPS",
      ...roadmap.nextSteps.map((item) => `- ${item}`),
      "",
      "AI-generated guidance. Verify recommended resources and adapt the plan to your needs."
    );

    const copyRequest = ++copyRequestRef.current;

    try {
      await navigator.clipboard.writeText(
        lines.join("\n")
      );

      if (copyRequest !== copyRequestRef.current) return;
      setCopyStatus("Roadmap copied successfully.");
    } catch {
      if (copyRequest !== copyRequestRef.current) return;
      setCopyStatus(
        "Unable to copy the roadmap. Please try again."
      );
    }
  }

  return (
    <div className="space-y-6">
      <section className={panelClass}>
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="min-w-0 flex-1">
            <div className="mb-3 flex items-center gap-2 text-sm font-medium text-primary">
              <GraduationCap className="size-5" />
              Your personalised roadmap
            </div>

            <h2 className="text-2xl font-bold text-foreground">
              {roadmap.title}
            </h2>

            <p className="mt-3 whitespace-pre-wrap text-sm leading-relaxed text-muted">
              {roadmap.summary}
            </p>
          </div>

          <button
            type="button"
            onClick={copyRoadmap}
            className={secondaryButton}
          >
            <Copy className="size-4" />
            Copy roadmap
          </button>
        </div>

        <p
          role="status"
          className="mt-2 text-sm text-muted"
        >
          {copyStatus}
        </p>

        <div className="mt-5 grid grid-cols-2 gap-3 lg:grid-cols-4">
          {[
            {
              label: "Duration",
              value: `${roadmap.weeks.length} weeks`,
            },
            {
              label: "Weekly budget",
              value: `${weeklyHours} hrs`,
            },
            {
              label: "Planned study",
              value: `${plannedHours} hrs`,
            },
            {
              label: "Learning tasks",
              value: totalTasks,
            },
          ].map((item) => (
            <div
              key={item.label}
              className="rounded-xl border border-border bg-surface-secondary p-4"
            >
              <p className="text-xs text-muted">
                {item.label}
              </p>

              <p className="mt-1 text-xl font-bold text-foreground">
                {item.value}
              </p>
            </div>
          ))}
        </div>

        <div className="mt-6 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="font-semibold text-foreground">
              Learning progress
            </h3>

            <span className="text-sm font-medium text-primary">
              {progress}%
            </span>
          </div>

          <progress
            aria-label="Learning progress"
            value={completedTasks}
            max={totalTasks || 1}
            className="h-3 w-full overflow-hidden rounded-full accent-primary"
          />

          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-sm text-muted">
              {completedTasks} of {totalTasks} tasks completed
            </p>

            <button
              type="button"
              disabled={completedTasks === 0}
              onClick={resetProgress}
              className={secondaryButton}
            >
              <RotateCcw className="size-4" />
              Reset progress
            </button>
          </div>
        </div>
      </section>

      <div className="grid gap-6 lg:grid-cols-2">
        <section className={panelClass}>
          <h3 className="flex items-center gap-2 font-semibold text-foreground">
            <CheckCircle2 className="size-5 text-success" />
            Existing strengths
          </h3>

          {roadmap.existingStrengths.length > 0 ? (
            <ul className="mt-4 space-y-3">
              {roadmap.existingStrengths.map(
                (strength, index) => (
                  <li
                    key={index}
                    className="flex items-start gap-2 text-sm leading-relaxed text-muted"
                  >
                    <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-success" />
                    {strength}
                  </li>
                )
              )}
            </ul>
          ) : (
            <p className="mt-4 text-sm text-muted">
              No existing strengths identified from the supplied information.
            </p>
          )}
        </section>

        <section className={panelClass}>
          <h3 className="flex items-center gap-2 font-semibold text-foreground">
            <Target className="size-5 text-primary" />
            Potential skill gaps
          </h3>

          {roadmap.skillGaps.length > 0 ? (
            <div className="mt-4 space-y-3">
              {roadmap.skillGaps.map((gap, index) => (
                <div
                  key={index}
                  className="rounded-xl border border-border p-4"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="font-medium text-foreground">
                      {gap.skill}
                    </p>

                    <span
                      className={`rounded-full px-2.5 py-1 text-xs font-medium ${getPriorityClass(gap.priority)}`}
                    >
                      {gap.priority} priority
                    </span>
                  </div>

                  <p className="mt-2 text-xs text-muted">
                    Target level: {gap.targetLevel}
                  </p>

                  <p className="mt-2 text-sm leading-relaxed text-muted">
                    {gap.reason}
                  </p>
                </div>
              ))}
            </div>
          ) : (
            <p className="mt-4 text-sm text-muted">
              No specific skill gaps identified.
            </p>
          )}
        </section>
      </div>

      <section className="space-y-4">
        <h3 className="flex items-center gap-2 text-xl font-semibold text-foreground">
          <CalendarDays className="size-5 text-primary" />
          Weekly learning plan
        </h3>

        {roadmap.weeks.map((week) => {
          const weekHours = week.tasks.reduce(
            (total, task) => total + task.estimatedHours,
            0
          );

          const weekCompleted = week.tasks.filter(
            (_, index) => completed[`${week.week}-${index}`]
          ).length;

          return (
            <article
              key={week.week}
              className={panelClass}
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wide text-primary">
                    Week {week.week}
                  </p>

                  <h4 className="mt-1 text-lg font-semibold text-foreground">
                    {week.title}
                  </h4>
                </div>

                <div className="flex items-center gap-2 text-sm text-muted">
                  <Clock3 className="size-4" />
                  {weekHours} / {weeklyHours} hours
                </div>
              </div>

              <p className="mt-3 text-sm leading-relaxed text-muted">
                {week.objective}
              </p>

              <div className="mt-4 flex flex-wrap gap-2">
                {week.topics.map((topic, index) => (
                  <span
                    key={index}
                    className="rounded-lg bg-surface-secondary px-3 py-1.5 text-xs text-foreground"
                  >
                    {topic}
                  </span>
                ))}
              </div>

              <div className="mt-5 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <h5 className="text-sm font-semibold text-foreground">
                    Learning tasks
                  </h5>

                  <span className="text-xs text-muted">
                    {weekCompleted}/{week.tasks.length} completed
                  </span>
                </div>

                {week.tasks.map((task, index) => {
                  const key = `${week.week}-${index}`;
                  const done = !!completed[key];

                  return (
                    <label
                      key={key}
                      className="flex cursor-pointer items-start gap-3 rounded-xl border border-border p-4 transition-colors hover:bg-surface-secondary"
                    >
                      <input
                        type="checkbox"
                        checked={done}
                        onChange={() => toggleTask(key)}
                        className="mt-1 size-4 shrink-0 accent-primary"
                      />

                      <span className="min-w-0 flex-1">
                        <span
                          className={`block text-sm font-medium ${done ? "text-muted line-through" : "text-foreground"}`}
                        >
                          {task.title}
                        </span>

                        <span className="mt-1 block text-xs leading-relaxed text-muted">
                          {task.description}
                        </span>

                        <span className="mt-2 block text-xs font-medium text-primary">
                          {task.estimatedHours} hours
                        </span>
                      </span>
                    </label>
                  );
                })}
              </div>

              {week.resources.length > 0 && (
                <div className="mt-5 space-y-3">
                  <h5 className="flex items-center gap-2 text-sm font-semibold text-foreground">
                    <BookOpen className="size-4 text-primary" />
                    Suggested learning resources
                  </h5>

                  {week.resources.map(
                    (resource, index) => (
                      <div
                        key={index}
                        className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border p-3"
                      >
                        <div className="min-w-0 flex-1">
                          <p className="text-sm font-medium text-foreground">
                            {resource.title}
                          </p>

                          <p className="mt-1 text-xs text-muted">
                            {resource.provider} · {resource.type}
                          </p>

                          <p className="mt-2 break-words text-xs text-muted">
                            Search query: {resource.searchQuery}
                          </p>

                          <p className="mt-1 text-xs text-muted">
                            Review this query before sharing it
                            with Google Search.
                          </p>
                        </div>

                        <a
                          href={`https://www.google.com/search?q=${encodeURIComponent(resource.searchQuery)}`}
                          onClick={(event) => {
                            if (!window.confirm(
                              "This search sends the displayed query to Google. Continue only if it contains no private information."
                            )) {
                              event.preventDefault();
                            }
                          }}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1.5 text-sm font-medium text-primary hover:underline"
                          aria-label={`Search for ${resource.title} in a new tab`}
                        >
                          Search resource
                          <ExternalLink className="size-3.5" />
                        </a>
                      </div>
                    )
                  )}
                </div>
              )}

              <div className="mt-5 rounded-xl border border-primary/20 bg-primary/5 p-4">
                <p className="flex items-center gap-2 text-sm font-semibold text-primary">
                  <Target className="size-4" />
                  Weekly milestone
                </p>

                <p className="mt-2 text-sm leading-relaxed text-foreground">
                  {week.milestone}
                </p>
              </div>
            </article>
          );
        })}
      </section>

      {roadmap.projects.length > 0 && (
        <section className={panelClass}>
          <h3 className="flex items-center gap-2 text-lg font-semibold text-foreground">
            <Code2 className="size-5 text-primary" />
            Portfolio projects
          </h3>

          <div className="mt-4 grid gap-4 lg:grid-cols-2">
            {roadmap.projects.map((project, index) => (
              <article
                key={index}
                className="rounded-xl border border-border p-4"
              >
                <h4 className="font-semibold text-foreground">
                  {project.title}
                </h4>

                <p className="mt-2 text-sm leading-relaxed text-muted">
                  {project.description}
                </p>

                <div className="mt-3 flex flex-wrap gap-2">
                  {project.skills.map((skill, skillIndex) => (
                    <span
                      key={skillIndex}
                      className="rounded-lg bg-surface-secondary px-2.5 py-1 text-xs text-foreground"
                    >
                      {skill}
                    </span>
                  ))}
                </div>

                <h5 className="mt-4 text-sm font-medium text-foreground">
                  Deliverables
                </h5>

                <ul className="mt-2 list-disc space-y-2 pl-5 text-sm text-muted">
                  {project.deliverables.map(
                    (item, itemIndex) => (
                      <li key={itemIndex}>{item}</li>
                    )
                  )}
                </ul>
              </article>
            ))}
          </div>
        </section>
      )}

      <div className="grid gap-6 lg:grid-cols-2">
        <section className={panelClass}>
          <h3 className="flex items-center gap-2 font-semibold text-foreground">
            <Lightbulb className="size-5 text-warning" />
            Study tips
          </h3>

          {roadmap.studyTips.length > 0 ? (
            <ul className="mt-4 list-disc space-y-3 pl-5 text-sm leading-relaxed text-muted">
              {roadmap.studyTips.map((tip, index) => (
                <li key={index}>{tip}</li>
              ))}
            </ul>
          ) : (
            <p className="mt-4 text-sm text-muted">
              No additional study tips provided.
            </p>
          )}
        </section>

        <section className={panelClass}>
          <h3 className="flex items-center gap-2 font-semibold text-foreground">
            <Target className="size-5 text-primary" />
            Next steps
          </h3>

          <ol className="mt-4 list-decimal space-y-3 pl-5 text-sm leading-relaxed text-muted">
            {roadmap.nextSteps.map((step, index) => (
              <li key={index}>{step}</li>
            ))}
          </ol>
        </section>
      </div>

      <p className="rounded-xl border border-border bg-surface-secondary p-4 text-xs leading-relaxed text-muted">
        This roadmap is AI-generated guidance, not a verified
        assessment of your abilities. Resource recommendations,
        availability and pricing have not been independently
        verified. Opening a resource search sends its search
        query to Google. Learning progress is temporary.
        Copy your roadmap before leaving this page.
      </p>
    </div>
  );
}
