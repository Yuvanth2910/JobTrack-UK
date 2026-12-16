"use client";

import { useState } from "react";

import {
  BriefcaseBusiness,
  Code2,
  GraduationCap,
  ListChecks,
  MessageSquare,
  Clipboard,
  Check,
  AlertCircle,
} from "lucide-react";

import type { ReactNode } from "react";

import type {
  JobDescriptionAnalysis,
} from "@/lib/ai/job-description/schema";

interface Props {
  analysis: JobDescriptionAnalysis;
}

function Section({
  title,
  icon,
  children,
}: {
  title: string;
  icon: ReactNode;
  children: ReactNode;
}) {
  return (
    <section className="min-w-0 rounded-2xl border border-border bg-surface p-5 shadow-sm sm:p-6">
      <h2 className="mb-5 flex items-center gap-2 text-lg font-semibold text-foreground">
        <span className="text-primary">{icon}</span>
        {title}
      </h2>

      {children}
    </section>
  );
}

function SkillGroup({
  title,
  skills,
}: {
  title: string;
  skills: string[];
}) {
  return (
    <div>
      <h3 className="mb-3 text-sm font-semibold text-foreground">
        {title}
      </h3>

      {skills.length ? (
        <div className="flex flex-wrap gap-2">
          {skills.map((skill, index) => (
            <span
              key={index}
              className="max-w-full break-words rounded-lg border border-border bg-surface-secondary px-3 py-1.5 text-sm text-foreground"
            >
              {skill}
            </span>
          ))}
        </div>
      ) : (
        <p className="text-sm text-muted">
          Not specified.
        </p>
      )}
    </div>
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
    <ul className="list-disc space-y-2 break-words pl-5 text-sm leading-6 text-foreground">
      {items.map((item, index) => (
        <li key={index}>{item}</li>
      ))}
    </ul>
  );
}

function formatAnalysis(
  analysis: JobDescriptionAnalysis
) {
  const list = (items: string[]) =>
    items.length
      ? items.map((item) => "- " + item).join("\n")
      : "Not specified.";

  return [
    analysis.roleTitle,
    analysis.companyName || "Company not specified",
    "Experience level: " + analysis.experienceLevel,

    "ROLE OVERVIEW",
    analysis.roleSummary,

    "ESSENTIAL TECHNICAL SKILLS",
    list(analysis.technicalSkills.essential),

    "DESIRABLE TECHNICAL SKILLS",
    list(analysis.technicalSkills.desirable),

    "OTHER TECHNICAL SKILLS",
    list(analysis.technicalSkills.unspecified),

    "SOFT SKILLS",
    list(analysis.softSkills),

    "RESPONSIBILITIES",
    list(analysis.responsibilities),

    "ESSENTIAL QUALIFICATIONS",
    list(analysis.qualifications.essential),

    "DESIRABLE QUALIFICATIONS",
    list(analysis.qualifications.desirable),

    "OTHER QUALIFICATIONS",
    list(analysis.qualifications.unspecified),

    "EMPLOYMENT DETAILS",
    "Employment type: " +
      (analysis.employmentDetails.employmentType || "Not specified"),
    "Location: " +
      (analysis.employmentDetails.location || "Not specified"),
    "Work arrangement: " +
      (analysis.employmentDetails.workArrangement || "Not specified"),
    "Salary: " +
      (analysis.employmentDetails.salary || "Not specified"),
    "Visa sponsorship: " +
      (analysis.employmentDetails.visaSponsorship || "Not specified"),

    "INTERVIEW PRACTICE",
    analysis.interviewTopics.map((item) =>
      [
        item.topic,
        item.reason,
        "Practice question: " + item.sampleQuestion,
      ].join("\n")
    ).join("\n\n") || "Not specified.",

    "PREPARATION STEPS",
    list(analysis.preparationSteps),

    "MISSING INFORMATION",
    list(analysis.missingInformation),

    "AI-generated analysis. Verify against the original job description.",
  ].join("\n\n");
}

export function JobDescriptionResults({
  analysis,
}: Props) {
  const [copyStatus, setCopyStatus] = useState<
    "idle" | "copied" | "error"
  >("idle");

  async function copyAnalysis() {
    try {
      await navigator.clipboard.writeText(
        formatAnalysis(analysis)
      );

      setCopyStatus("copied");
    } catch {
      setCopyStatus("error");
    }
  }

  const employmentDetails = [
    ["Employment type", analysis.employmentDetails.employmentType],
    ["Location", analysis.employmentDetails.location],
    ["Work arrangement", analysis.employmentDetails.workArrangement],
    ["Salary", analysis.employmentDetails.salary],
    ["Visa sponsorship", analysis.employmentDetails.visaSponsorship],
  ];

  return (
    <div className="min-w-0 space-y-6">
      <section className="rounded-2xl border border-border bg-surface p-5 shadow-sm sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="min-w-0">
            <p className="text-sm font-semibold text-primary">
              Analysis results
            </p>

            <h2 className="mt-2 break-words text-2xl font-bold text-foreground">
              {analysis.roleTitle}
            </h2>

            <p className="mt-1 break-words text-sm text-muted">
              {analysis.companyName || "Company not specified"}
            </p>
          </div>

          <button
            type="button"
            onClick={copyAnalysis}
            className="inline-flex items-center gap-2 rounded-xl border border-border px-4 py-2.5 text-sm font-semibold hover:bg-surface-secondary"
          >
            {copyStatus === "copied" ? (
              <Check size={17} aria-hidden="true" />
            ) : (
              <Clipboard size={17} aria-hidden="true" />
            )}

            {copyStatus === "copied"
              ? "Copied"
              : "Copy analysis"}
          </button>
        </div>

        {copyStatus === "error" && (
          <p role="alert" className="mt-2 text-sm text-danger">
            Unable to copy the analysis.
          </p>
        )}

        {copyStatus === "copied" && (
          <p role="status" className="sr-only">
            Analysis copied to clipboard.
          </p>
        )}

        <span className="mt-4 inline-block rounded-lg bg-surface-secondary px-3 py-1.5 text-sm font-medium">
          {analysis.experienceLevel}
        </span>

        <p className="mt-4 break-words text-sm leading-7 text-muted">
          {analysis.roleSummary}
        </p>
      </section>

      <div className="grid gap-6 xl:grid-cols-2">
        <Section
          title="Technical skills"
          icon={<Code2 size={21} aria-hidden="true" />}
        >
          <div className="space-y-5">
            <SkillGroup
              title="Essential skills"
              skills={analysis.technicalSkills.essential}
            />

            <SkillGroup
              title="Desirable skills"
              skills={analysis.technicalSkills.desirable}
            />

            <SkillGroup
              title="Priority not specified"
              skills={analysis.technicalSkills.unspecified}
            />

            <SkillGroup
              title="Soft skills"
              skills={analysis.softSkills}
            />
          </div>
        </Section>

        <Section
          title="Employment details"
          icon={<BriefcaseBusiness size={21} aria-hidden="true" />}
        >
          <dl className="divide-y divide-border">
            {employmentDetails.map(([label, value]) => (
              <div
                key={label}
                className="grid gap-1 py-3 sm:grid-cols-2"
              >
                <dt className="text-sm text-muted">
                  {label}
                </dt>

                <dd className="break-words text-sm font-medium">
                  {value || "Not specified"}
                </dd>
              </div>
            ))}
          </dl>
        </Section>

        <Section
          title="Key responsibilities"
          icon={<ListChecks size={21} aria-hidden="true" />}
        >
          <DetailList items={analysis.responsibilities} />
        </Section>

        <Section
          title="Qualifications"
          icon={<GraduationCap size={21} aria-hidden="true" />}
        >
          <div className="space-y-5">
            {[
              ["Essential", analysis.qualifications.essential],
              ["Desirable", analysis.qualifications.desirable],
              ["Priority not specified", analysis.qualifications.unspecified],
            ].map(([title, items]) => (
              <div key={title as string}>
                <h3 className="mb-2 text-sm font-semibold">
                  {title}
                </h3>

                <DetailList items={items as string[]} />
              </div>
            ))}
          </div>
        </Section>
      </div>

      <Section
        title="Interview preparation"
        icon={<MessageSquare size={21} aria-hidden="true" />}
      >
        <p className="mb-4 text-sm text-muted">
          Suggested practice questions, not confirmed employer questions.
        </p>

        {analysis.interviewTopics.length === 0 && (
          <p className="text-sm text-muted">
            No interview topics suggested.
          </p>
        )}

        <div className="grid gap-4 xl:grid-cols-2">
          {analysis.interviewTopics.map((item, index) => (
            <article
              key={index}
              className="min-w-0 break-words rounded-xl border border-border bg-surface-secondary p-4"
            >
              <h3 className="font-semibold">
                {item.topic}
              </h3>

              <p className="mt-2 text-sm leading-6 text-muted">
                {item.reason}
              </p>

              <p className="mt-4 text-xs font-semibold text-primary">
                PRACTICE QUESTION
              </p>

              <p className="mt-2 text-sm leading-6">
                {item.sampleQuestion}
              </p>
            </article>
          ))}
        </div>
      </Section>

      <div className="grid gap-6 xl:grid-cols-2">
        <Section
          title="Recommended preparation"
          icon={<ListChecks size={21} aria-hidden="true" />}
        >
          <DetailList items={analysis.preparationSteps} />
        </Section>

        <Section
          title="Missing information"
          icon={<AlertCircle size={21} aria-hidden="true" />}
        >
          <DetailList items={analysis.missingInformation} />
        </Section>
      </div>

      <p className="text-xs leading-5 text-muted">
        AI-generated analysis may contain mistakes.
        Verify all requirements, salary and visa sponsorship
        information against the original job advertisement.
      </p>
    </div>
  );
}
