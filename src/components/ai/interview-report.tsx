"use client";

import { useState } from "react";

import {
  Trophy,
  Clipboard,
  Check,
} from "lucide-react";

import type {
  InterviewSetup,
  InterviewAnswerRecord,
} from "@/lib/ai/interview-coach/schema";

import {
  calculateInterviewScore,
  collectInterviewRecommendations,
} from "@/lib/ai/interview-coach/scoring";

import {
  InterviewFeedback,
} from "./interview-feedback";

export function InterviewReport({
  session,
  records,
}: {
  session: InterviewSetup;
  records: InterviewAnswerRecord[];
}) {
  const [copyStatus, setCopyStatus] = useState<
    "idle" | "copied" | "error"
  >("idle");

  const score = calculateInterviewScore(records);

  const recommendations =
    collectInterviewRecommendations(records);

  async function copyReport() {
    const report = [
      "JobTrack UK - AI Interview Report",
      "",
      `Role: ${session.jobTitle}`,
      `Company: ${session.company || "Not specified"}`,
      `Interview type: ${session.interviewType}`,
      `Experience level: ${session.experienceLevel}`,
      `Questions answered: ${records.length}/${session.questionCount}`,
      `Overall score: ${score.averageScore ?? "Not assessed"}/10`,
      `Percentage: ${score.percentage ?? "Not assessed"}%`,
      `Performance: ${score.performance}`,
      "",
      "QUESTION FEEDBACK",
      ...records.flatMap((record, index) => [
        "",
        `Question ${index + 1}: ${record.question.question}`,
        `Category: ${record.question.category}`,
        `Topic: ${record.question.topic}`,
        `Your answer: ${record.answer}`,
        `Score: ${record.feedback.score}/10`,
        `Assessment: ${record.feedback.assessment}`,
        "Strengths:",
        ...record.feedback.strengths.map(
          (item) => `- ${item}`
        ),
        "Improvement areas:",
        ...record.feedback.improvementAreas.map(
          (item) => `- ${item}`
        ),
        "Missing points:",
        ...record.feedback.missingPoints.map(
          (item) => `- ${item}`
        ),
        `Suggested answer: ${record.feedback.suggestedAnswer}`,
        "Practice recommendations:",
        ...record.feedback.practiceTips.map(
          (item) => `- ${item}`
        ),
      ]),
      "",
      "OVERALL STRENGTHS",
      ...recommendations.strengths.map(
        (item) => `- ${item}`
      ),
      "",
      "IMPROVEMENT AREAS",
      ...recommendations.improvementAreas.map(
        (item) => `- ${item}`
      ),
      "",
      "PRACTICE RECOMMENDATIONS",
      ...recommendations.practiceTips.map(
        (item) => `- ${item}`
      ),
      "",
      "AI-generated practice assessment only.",
      "This report does not predict hiring outcomes.",
    ].join("\n");

    try {
      await navigator.clipboard.writeText(report);
      setCopyStatus("copied");
    } catch {
      setCopyStatus("error");
    }
  }

  const statistics = [
    {
      label: "Average score",
      value: score.averageScore === null
        ? "N/A"
        : `${score.averageScore.toFixed(1)}/10`,
    },
    {
      label: "Overall percentage",
      value: score.percentage === null
        ? "N/A"
        : `${score.percentage}%`,
    },
    {
      label: "Strong answers",
      value: score.strongAnswers,
    },
    {
      label: "Adequate answers",
      value: score.adequateAnswers,
    },
    {
      label: "Need improvement",
      value: score.improvementAnswers,
    },
    {
      label: "Questions answered",
      value: `${records.length}/${session.questionCount}`,
    },
  ];

  const recommendationGroups = [
    {
      title: "Overall strengths",
      items: recommendations.strengths,
    },
    {
      title: "Areas to improve",
      items: recommendations.improvementAreas,
    },
    {
      title: "Recommended practice",
      items: recommendations.practiceTips,
    },
  ];

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div className="space-y-2">
          <Trophy className="h-10 w-10 text-primary" />

          <h2 className="text-2xl font-bold text-foreground">
            Interview completed
          </h2>

          <p className="text-sm text-muted">
            {session.jobTitle} · {score.performance}
          </p>
        </div>

        <button
          type="button"
          onClick={copyReport}
          className="inline-flex items-center gap-2 rounded-xl border border-border px-4 py-3 text-sm font-medium text-foreground hover:bg-surface-secondary"
        >
          {copyStatus === "copied" ? (
            <Check className="h-4 w-4 text-success" />
          ) : (
            <Clipboard className="h-4 w-4" />
          )}

          {copyStatus === "copied"
            ? "Report copied"
            : "Copy report"}
        </button>
      </header>

      <p role="status" className="text-xs text-muted">
        {copyStatus === "copied"
          ? "Interview report copied to clipboard."
          : copyStatus === "error"
            ? "Unable to copy the report. Please try again."
            : ""}
      </p>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        {statistics.map((item) => (
          <div
            key={item.label}
            className="space-y-2 rounded-xl border border-border bg-background p-4"
          >
            <p className="text-xs text-muted">
              {item.label}
            </p>

            <p className="text-xl font-bold text-foreground">
              {item.value}
            </p>
          </div>
        ))}
      </div>

      <section className="space-y-4">
        <h3 className="font-semibold text-foreground">
          Question performance
        </h3>

        {records.map((record, index) => (
          <div key={index} className="space-y-2">
            <div className="flex items-start justify-between gap-3 text-sm">
              <span className="min-w-0 break-words text-foreground">
                {index + 1}. {record.question.topic}
              </span>

              <span className="shrink-0 font-semibold text-primary">
                {record.feedback.score}/10
              </span>
            </div>

            <progress
              value={record.feedback.score}
              max={10}
              aria-label={`Question ${index + 1} score`}
              className="h-2 w-full accent-primary"
            />
          </div>
        ))}
      </section>

      {recommendationGroups.map((group) => (
        <section
          key={group.title}
          className="space-y-3 rounded-xl border border-border bg-background p-4"
        >
          <h3 className="font-semibold text-foreground">
            {group.title}
          </h3>

          {group.items.length ? (
            <ul className="list-disc space-y-2 pl-5 text-sm leading-relaxed text-muted">
              {group.items.map((item, index) => (
                <li key={index}>{item}</li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-muted">
              No additional points identified.
            </p>
          )}
        </section>
      ))}

      <section className="space-y-3">
        <h3 className="font-semibold text-foreground">
          Review individual answers
        </h3>

        {records.map((record, index) => (
          <details
            key={index}
            className="rounded-xl border border-border p-4"
          >
            <summary className="cursor-pointer text-sm font-medium text-foreground">
              Question {index + 1}:{" "}
              {record.question.topic}
              {" · "}
              {record.feedback.score}/10
            </summary>

            <div className="mt-5">
              <InterviewFeedback record={record} />
            </div>
          </details>
        ))}
      </section>

      <p className="rounded-xl border border-border bg-surface-secondary p-4 text-xs leading-relaxed text-muted">
        This report summarises AI-generated practice
        feedback. Scores are subjective and may contain
        inaccuracies. They are not an official assessment
        or prediction of interview success. Copy your report
        before leaving this page if you want to retain it.
      </p>
    </div>
  );
}
