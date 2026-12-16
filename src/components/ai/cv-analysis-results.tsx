"use client";

import { useState, type ReactNode } from "react";

import {
  FileCheck,
  Code2,
  GraduationCap,
  BriefcaseBusiness,
  Target,
  ListChecks,
  Clipboard,
  Check,
} from "lucide-react";

import type {
  CVAnalysis,
} from "@/lib/ai/cv-analysis/schema";

import {
  calculateJobMatchScore,
} from "@/lib/ai/cv-analysis/scoring";

interface Props {
  analysis: CVAnalysis;
}

function Section({
  title,
  icon,
  children,
}: {
  title: string;
  icon?: ReactNode;
  children: ReactNode;
}) {
  return (
    <section className="space-y-4 rounded-2xl border border-border bg-surface p-5 sm:p-6">
      <h3 className="flex items-center gap-2 font-semibold text-foreground">
        {icon}
        {title}
      </h3>

      {children}
    </section>
  );
}

function DetailList({
  items,
}: {
  items: string[];
}) {
  if (!items.length) {
    return (
      <p className="text-sm text-muted">
        Not specified.
      </p>
    );
  }

  return (
    <ul className="list-disc space-y-2 pl-5 text-sm leading-relaxed text-foreground">
      {items.map((item, index) => (
        <li key={index}>{item}</li>
      ))}
    </ul>
  );
}

function Skills({
  items,
}: {
  items: string[];
}) {
  if (!items.length) {
    return (
      <p className="text-sm text-muted">
        No skills identified.
      </p>
    );
  }

  return (
    <div className="flex flex-wrap gap-2">
      {items.map((item, index) => (
        <span
          key={index}
          className="rounded-lg border border-border bg-surface-secondary px-3 py-1.5 text-sm text-foreground"
        >
          {item}
        </span>
      ))}
    </div>
  );
}

export function CVAnalysisResults({
  analysis,
}: Props) {
  const [copyStatus, setCopyStatus] =
    useState<"idle" | "copied" | "error">("idle");

  const match = analysis.jobMatch;

  const score = match
    ? calculateJobMatchScore(match.requirements)
    : null;

  async function copyReport() {
    const sections = [
      "JOBTRACK UK — CV ANALYSIS",
      `Experience level: ${analysis.experienceLevel}`,
      `Professional summary:\n${analysis.professionalSummary}`,
      `Technical skills:\n${analysis.technicalSkills.join(", ")}`,
      `Soft skills:\n${analysis.softSkills.join(", ")}`,
      `Education:\n${analysis.education.join("\n")}`,
      `Work experience:\n${analysis.workExperience.join("\n")}`,
      `Projects:\n${analysis.projects.join("\n")}`,
      `Certifications:\n${analysis.certifications.join("\n")}`,
      `Strengths:\n${analysis.strengths.join("\n")}`,
      `Improvement areas:\n${analysis.improvementAreas.join("\n")}`,
      `Missing information:\n${analysis.missingInformation.join("\n")}`,
      `Formatting recommendations:\n${analysis.formattingRecommendations.join("\n")}`,
      `Suggested summary:\n${analysis.suggestedSummary}`,
    ];

    if (match && score) {
      sections.push(
        `Target role: ${match.targetRole}`,
        `Job match: ${
          score.score === null
            ? "Insufficient information"
            : `${score.score}%`
        }`,
        `Match assessment: ${score.level}`,
        match.summary,
        ...match.requirements.map(
          (requirement) =>
            [
              requirement.requirement,
              `Priority: ${requirement.priority}`,
              `Category: ${requirement.category}`,
              `Status: ${requirement.status}`,
              `Evidence: ${requirement.evidence ?? "Not evidenced"}`,
              `Recommendation: ${requirement.recommendation}`,
            ].join("\n")
        ),
        `Preparation steps:\n${match.preparationSteps.join("\n")}`
      );
    }

    sections.push(
      "AI-generated guidance. Verify all information before use.",
      "The job-match score is an estimate based on assessed CV evidence, not an official ATS score."
    );

    try {
      await navigator.clipboard.writeText(
        sections.join("\n\n")
      );

      setCopyStatus("copied");
    } catch {
      setCopyStatus("error");
    }
  }

  return (
    <div className="space-y-5">
      <section className="rounded-2xl border border-border bg-surface p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <FileCheck className="h-6 w-6 text-primary" />

            <div>
              <h2 className="text-xl font-semibold text-foreground">
                CV Analysis Report
              </h2>

              <p className="text-sm text-muted">
                {analysis.experienceLevel}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={copyReport}
            className="flex items-center gap-2 rounded-xl border border-border px-4 py-2 text-sm font-medium text-foreground hover:bg-surface-secondary"
          >
            {copyStatus === "copied" ? (
              <Check className="h-4 w-4" />
            ) : (
              <Clipboard className="h-4 w-4" />
            )}

            {copyStatus === "copied"
              ? "Copied"
              : "Copy report"}
          </button>
        </div>

        <p
          role="status"
          className="mt-2 text-sm text-muted"
        >
          {copyStatus === "error"
            ? "Unable to copy the report."
            : copyStatus === "copied"
              ? "Report copied to clipboard."
              : ""}
        </p>

        <p className="mt-4 whitespace-pre-wrap text-sm leading-relaxed text-foreground">
          {analysis.professionalSummary}
        </p>
      </section>

      {match && score && (
        <Section
          title="Job Match Assessment"
          icon={<Target className="h-5 w-5 text-primary" />}
        >
          <div className="space-y-2">
            <p className="font-medium text-foreground">
              {match.targetRole}
            </p>

            <p className="text-4xl font-bold text-primary">
              {score.score === null
                ? "N/A"
                : `${score.score}%`}
            </p>

            <p className="text-sm font-medium text-foreground">
              {score.level}
            </p>

            {score.score !== null && (
              <progress
                value={score.score}
                max={100}
                aria-label="Job match score"
                className="h-3 w-full accent-primary"
              />
            )}
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            {[
              {
                label: "Matched",
                value: score.matchedRequirements,
              },
              {
                label: "Partially matched",
                value: score.partiallyMatchedRequirements,
              },
              {
                label: "Not evidenced",
                value: score.notEvidencedRequirements,
              },
            ].map((item) => (
              <div
                key={item.label}
                className="rounded-xl border border-border bg-surface-secondary p-4"
              >
                <p className="text-2xl font-semibold text-foreground">
                  {item.value}
                </p>

                <p className="text-sm text-muted">
                  {item.label}
                </p>
              </div>
            ))}
          </div>

          <div className="rounded-xl border border-border p-4">
            <p className="text-sm font-medium text-foreground">
              Essential requirements match
            </p>

            <p className="mt-1 text-2xl font-semibold text-foreground">
              {score.essentialScore === null
                ? "N/A"
                : `${score.essentialScore}%`}
            </p>

            <p className="mt-1 text-sm text-muted">
              {score.essentialNotEvidenced} essential
              requirements not evidenced.
            </p>
          </div>

          <p className="text-sm leading-relaxed text-foreground">
            {match.summary}
          </p>

          <p className="text-xs leading-relaxed text-muted">
            Based on {score.totalRequirements} distinct
            assessed requirements. Essential requirements
            receive weight 3, desirable 2 and unspecified 1.
            Partial matches receive half credit.
            This is not an official ATS score or a hiring
            prediction.
          </p>
        </Section>
      )}

      <div className="grid gap-5 lg:grid-cols-2">
        <Section
          title="Technical Skills"
          icon={<Code2 className="h-5 w-5 text-primary" />}
        >
          <Skills items={analysis.technicalSkills} />
        </Section>

        <Section title="Soft Skills">
          <Skills items={analysis.softSkills} />
        </Section>

        <Section
          title="Education"
          icon={
            <GraduationCap className="h-5 w-5 text-primary" />
          }
        >
          <DetailList items={analysis.education} />
        </Section>

        <Section
          title="Work Experience"
          icon={
            <BriefcaseBusiness className="h-5 w-5 text-primary" />
          }
        >
          <DetailList items={analysis.workExperience} />
        </Section>

        <Section title="Projects">
          <DetailList items={analysis.projects} />
        </Section>

        <Section title="Certifications">
          <DetailList items={analysis.certifications} />
        </Section>

        <Section title="CV Strengths">
          <DetailList items={analysis.strengths} />
        </Section>

        <Section title="Improvement Areas">
          <DetailList items={analysis.improvementAreas} />
        </Section>
      </div>

      {match && (
        <Section
          title="Requirement Comparison"
          icon={
            <ListChecks className="h-5 w-5 text-primary" />
          }
        >
          {!match.requirements.length && (
            <p className="text-sm text-muted">
              No comparable requirements were identified.
            </p>
          )}

          {match.requirements.map((item, index) => (
            <article
              key={index}
              className="space-y-3 rounded-xl border border-border p-4"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h4 className="font-medium text-foreground">
                  {item.requirement}
                </h4>

                <span
                  className={`rounded-lg bg-surface-secondary px-3 py-1 text-xs font-medium ${
                    item.status === "Matched"
                      ? "text-success"
                      : item.status === "Partially matched"
                        ? "text-warning"
                        : "text-muted"
                  }`}
                >
                  {item.status}
                </span>
              </div>

              <p className="text-xs text-muted">
                {item.priority} · {item.category}
              </p>

              <div className="space-y-1 text-sm">
                <p className="font-medium text-foreground">
                  CV evidence
                </p>

                <p className="text-muted">
                  {item.evidence ??
                    "No supporting evidence identified in the CV."}
                </p>
              </div>

              <div className="space-y-1 text-sm">
                <p className="font-medium text-foreground">
                  Recommendation
                </p>

                <p className="text-muted">
                  {item.recommendation}
                </p>
              </div>
            </article>
          ))}
        </Section>
      )}

      <Section title="Suggested Professional Summary">
        <p className="whitespace-pre-wrap text-sm leading-relaxed text-foreground">
          {analysis.suggestedSummary}
        </p>

        <p className="text-xs text-muted">
          Review and verify this summary before adding
          it to your CV.
        </p>
      </Section>

      <div className="grid gap-5 lg:grid-cols-2">
        <Section title="Missing Information">
          <DetailList items={analysis.missingInformation} />
        </Section>

        <Section title="Formatting Recommendations">
          <DetailList
            items={analysis.formattingRecommendations}
          />
        </Section>
      </div>

      {match && (
        <Section title="Preparation Roadmap">
          <DetailList items={match.preparationSteps} />
        </Section>
      )}

      <p className="rounded-xl border border-border bg-surface-secondary p-4 text-xs leading-relaxed text-muted">
        This report contains AI-generated career guidance.
        Verify all claims and recommendations before use.
        Missing CV evidence does not necessarily mean
        you lack a skill or qualification.
      </p>
    </div>
  );
}
