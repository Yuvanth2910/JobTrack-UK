"use client";

import { useState } from "react";

import {
  Sparkles,
  TrendingUp,
  Target,
  Lightbulb,
  CalendarDays,
  ShieldCheck,
  Copy,
} from "lucide-react";

import type {
  CareerInsightsResult,
  InsightFinding,
} from "@/lib/ai/career-insights/schema";

import type {
  CareerInsightsOverview,
} from "@/lib/ai/career-insights/context";

interface CareerInsightsResultsProps {
  insights: CareerInsightsResult;
  overview: CareerInsightsOverview;
}

const panelClass =
  "rounded-2xl border border-border bg-surface p-5 sm:p-6";

const priorityClasses = {
  High: "bg-danger/10 text-danger",
  Medium: "bg-warning/10 text-warning",
  Low: "bg-success/10 text-success",
};

function FindingList({
  findings,
  emptyMessage,
}: {
  findings: InsightFinding[];
  emptyMessage: string;
}) {
  if (findings.length === 0) {
    return (
      <p className="mt-4 text-sm text-muted">
        {emptyMessage}
      </p>
    );
  }

  return (
    <div className="mt-4 space-y-3">
      {findings.map((finding, index) => (
        <article
          key={index}
          className="rounded-xl border border-border p-4"
        >
          <h4 className="font-medium text-foreground">
            {finding.title}
          </h4>

          <p className="mt-2 text-sm leading-relaxed text-muted">
            {finding.observation}
          </p>

          <p className="mt-3 rounded-lg bg-surface-secondary p-3 text-xs leading-relaxed text-muted">
            <span className="font-semibold">
              AI-reported evidence:
            </span>{" "}
            {finding.evidence}
          </p>
        </article>
      ))}
    </div>
  );
}

export function CareerInsightsResults({
  insights,
  overview,
}: CareerInsightsResultsProps) {
  const [copyStatus, setCopyStatus] = useState("");

  async function copyReport() {
    const report = [
      "JOBTRACK UK — AI CAREER INSIGHTS",
      "",
      `Analysis date: ${overview.asOfDate}`,
      `Total applications: ${overview.summary.totalApplications}`,
      `Response rate: ${overview.summary.totalApplications === 0 ? "Not applicable" : `${overview.summary.responseRate}%`}`,
      `Current interviews: ${overview.summary.interviews}`,
      `Current offers: ${overview.summary.offers}`,
      `Awaiting response: ${overview.summary.awaitingResponse}`,
      `Rejected: ${overview.summary.rejected}`,
      `Withdrawn: ${overview.summary.withdrawn}`,
      `Follow-up opportunities: ${overview.followUpCount}`,
      `Recent records analysed: ${overview.includedApplications}`,
      `Older records omitted from detailed analysis: ${overview.omittedApplications}`,
      "",
      "CURRENT APPLICATION STATUSES",
      ...Object.entries(overview.statusCounts).map(
        ([status, count]) => `${status}: ${count}`
      ),
      "",
      "SUMMARY",
      insights.summary,
      "",
      "STRENGTHS",
      ...insights.strengths.map(
        (finding) =>
          `${finding.title}\n${finding.observation}\nAI-reported evidence: ${finding.evidence}`
      ),
      "",
      "AREAS FOR IMPROVEMENT",
      ...insights.areasForImprovement.map(
        (finding) =>
          `${finding.title}\n${finding.observation}\nAI-reported evidence: ${finding.evidence}`
      ),
      "",
      "RECOMMENDATIONS",
      ...insights.recommendations.map(
        (recommendation) =>
          `${recommendation.title} — ${recommendation.priority} priority\nCategory: ${recommendation.category}\nReason: ${recommendation.reason}\nAction: ${recommendation.action}`
      ),
      "",
      "WEEKLY ACTION PLAN",
      ...insights.weeklyActionPlan.map(
        (action) =>
          `Day ${action.day}: ${action.title}\n${action.description}\nExpected outcome: ${action.expectedOutcome}`
      ),
      "",
      "LIMITATIONS",
      ...insights.limitations.map(
        (limitation) => `- ${limitation}`
      ),
      "",
      "Statistics represent current application statuses, not historical transitions.",
      "AI-generated observations have not been independently verified.",
      "Recommendations do not guarantee employment outcomes.",
    ].join("\n");

    try {
      await navigator.clipboard.writeText(report);
      setCopyStatus("Career insights copied successfully.");
    } catch {
      setCopyStatus(
        "Unable to copy the report. Please try again."
      );
    }
  }

  return (
    <div className="space-y-6">
      <section className={panelClass}>
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <div className="flex items-center gap-2">
              <Sparkles className="size-5 text-primary" />

              <h2 className="text-xl font-semibold text-foreground">
                Your career insights
              </h2>
            </div>

            <p className="mt-1 text-sm text-muted">
              Based on application data as of{" "}
              {overview.asOfDate}
            </p>
          </div>

          <button
            type="button"
            onClick={copyReport}
            className="inline-flex items-center gap-2 rounded-xl border border-control-border px-4 py-2.5 text-sm font-medium text-foreground transition hover:bg-surface-secondary"
          >
            <Copy className="size-4" />
            Copy report
          </button>
        </div>

        <p
          role="status"
          className="mt-2 text-sm text-muted"
        >
          {copyStatus}
        </p>

        <p className="mt-4 whitespace-pre-wrap text-sm leading-relaxed text-foreground">
          {insights.summary}
        </p>

        <p className="mt-4 text-xs text-muted">
          Report snapshot:{" "}
          {overview.summary.totalApplications} applications,
          {" "}{overview.includedApplications} recent records
          included in detailed analysis.
        </p>
      </section>

      <div className="grid gap-6 lg:grid-cols-2">
        <section className={panelClass}>
          <h3 className="flex items-center gap-2 font-semibold text-foreground">
            <TrendingUp className="size-5 text-success" />
            Job-search strengths
          </h3>

          <FindingList
            findings={insights.strengths}
            emptyMessage="No evidence-supported strengths were identified from the available data."
          />
        </section>

        <section className={panelClass}>
          <h3 className="flex items-center gap-2 font-semibold text-foreground">
            <Target className="size-5 text-warning" />
            Areas for improvement
          </h3>

          <FindingList
            findings={insights.areasForImprovement}
            emptyMessage="No specific areas for improvement were identified from the available data."
          />
        </section>
      </div>

      <section className={panelClass}>
        <h3 className="flex items-center gap-2 font-semibold text-foreground">
          <Lightbulb className="size-5 text-primary" />
          Personalised recommendations
        </h3>

        <div className="mt-4 grid gap-4 lg:grid-cols-2">
          {insights.recommendations.map(
            (recommendation, index) => (
              <article
                key={index}
                className="rounded-xl border border-border p-4"
              >
                <div className="flex flex-wrap items-center gap-2">
                  <span
                    className={`rounded-full px-2.5 py-1 text-xs font-medium ${priorityClasses[recommendation.priority]}`}
                  >
                    {recommendation.priority} priority
                  </span>

                  <span className="text-xs text-muted">
                    {recommendation.category}
                  </span>
                </div>

                <h4 className="mt-3 font-semibold text-foreground">
                  {recommendation.title}
                </h4>

                <p className="mt-2 text-sm leading-relaxed text-muted">
                  {recommendation.reason}
                </p>

                <div className="mt-3 rounded-lg bg-surface-secondary p-3">
                  <p className="text-xs font-semibold text-foreground">
                    Recommended action
                  </p>

                  <p className="mt-1 text-sm leading-relaxed text-muted">
                    {recommendation.action}
                  </p>
                </div>
              </article>
            )
          )}
        </div>
      </section>

      <section className={panelClass}>
        <h3 className="flex items-center gap-2 font-semibold text-foreground">
          <CalendarDays className="size-5 text-primary" />
          Weekly action plan
        </h3>

        <div className="mt-5 space-y-4">
          {insights.weeklyActionPlan.map((action) => (
            <article
              key={action.day}
              className="flex items-start gap-4 rounded-xl border border-border p-4"
            >
              <div className="flex size-11 shrink-0 flex-col items-center justify-center rounded-xl bg-primary/10 text-primary">
                <span className="text-[10px] font-medium">
                  DAY
                </span>

                <span className="font-bold">
                  {action.day}
                </span>
              </div>

              <div className="min-w-0 flex-1">
                <h4 className="font-semibold text-foreground">
                  {action.title}
                </h4>

                <p className="mt-2 text-sm leading-relaxed text-muted">
                  {action.description}
                </p>

                <p className="mt-3 text-sm leading-relaxed text-muted">
                  <span className="font-medium text-foreground">
                    Expected outcome:
                  </span>{" "}
                  {action.expectedOutcome}
                </p>
              </div>
            </article>
          ))}
        </div>
      </section>

      <section className={panelClass}>
        <h3 className="flex items-center gap-2 font-semibold text-foreground">
          <ShieldCheck className="size-5 text-primary" />
          Analysis limitations
        </h3>

        <ul className="mt-4 list-disc space-y-2 pl-5 text-sm leading-relaxed text-muted">
          {insights.limitations.map(
            (limitation, index) => (
              <li key={index}>{limitation}</li>
            )
          )}
        </ul>

        <p className="mt-4 rounded-xl bg-surface-secondary p-4 text-xs leading-relaxed text-muted">
          Statistics describe current application statuses,
          not historical stage transitions. AI observations
          and recommendations have not been independently
          verified. No employment outcome is guaranteed.
          This report is temporary. Copy it before leaving.
        </p>
      </section>
    </div>
  );
}
