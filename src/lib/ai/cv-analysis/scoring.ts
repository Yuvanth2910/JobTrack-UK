import type { CVRequirement } from "./schema";

export const REQUIREMENT_WEIGHTS = {
  Essential: 3,
  Desirable: 2,
  Unspecified: 1,
} as const;

export const EVIDENCE_CREDITS = {
  Matched: 1,
  "Partially matched": 0.5,
  "Not evidenced": 0,
} as const;

export type MatchLevel =
  | "Strong evidence match"
  | "Moderate evidence match"
  | "Limited evidence match"
  | "Insufficient information";

export interface JobMatchScore {
  score: number | null;
  level: MatchLevel;
  totalRequirements: number;
  matchedRequirements: number;
  partiallyMatchedRequirements: number;
  notEvidencedRequirements: number;
  essentialRequirements: number;
  essentialMatched: number;
  essentialPartiallyMatched: number;
  essentialNotEvidenced: number;
  essentialScore: number | null;
  earnedPoints: number;
  maximumPoints: number;
}

function getMatchLevel(
  score: number | null
): MatchLevel {
  if (score === null) {
    return "Insufficient information";
  }

  if (score >= 80) {
    return "Strong evidence match";
  }

  if (score >= 60) {
    return "Moderate evidence match";
  }

  return "Limited evidence match";
}

export function calculateJobMatchScore(
  requirements: readonly CVRequirement[]
): JobMatchScore {
  let matchedRequirements = 0;
  let partiallyMatchedRequirements = 0;
  let notEvidencedRequirements = 0;

  let essentialRequirements = 0;
  let essentialMatched = 0;
  let essentialPartiallyMatched = 0;
  let essentialNotEvidenced = 0;

  let earnedPoints = 0;
  let maximumPoints = 0;

  const uniqueRequirements =
    new Map<string, CVRequirement>();

  for (const requirement of requirements) {
    const key = requirement.requirement
      .trim()
      .toLowerCase()
      .replace(/\s+/g, " ");

    const existing = uniqueRequirements.get(key);

    if (!existing) {
      uniqueRequirements.set(key, requirement);
      continue;
    }

    const priority =
      REQUIREMENT_WEIGHTS[requirement.priority] >
      REQUIREMENT_WEIGHTS[existing.priority]
        ? requirement.priority
        : existing.priority;

    const conservativeRequirement =
      EVIDENCE_CREDITS[requirement.status] <
      EVIDENCE_CREDITS[existing.status]
        ? requirement
        : existing;

    uniqueRequirements.set(key, {
      ...conservativeRequirement,
      priority,
    });
  }

  for (
    const requirement of uniqueRequirements.values()
  ) {
    const weight =
      REQUIREMENT_WEIGHTS[requirement.priority];

    const credit =
      EVIDENCE_CREDITS[requirement.status];

    maximumPoints += weight;
    earnedPoints += weight * credit;

    if (requirement.status === "Matched") {
      matchedRequirements++;
    } else if (
      requirement.status === "Partially matched"
    ) {
      partiallyMatchedRequirements++;
    } else {
      notEvidencedRequirements++;
    }

    if (requirement.priority === "Essential") {
      essentialRequirements++;

      if (requirement.status === "Matched") {
        essentialMatched++;
      } else if (
        requirement.status === "Partially matched"
      ) {
        essentialPartiallyMatched++;
      } else {
        essentialNotEvidenced++;
      }
    }
  }

  const score = maximumPoints > 0
    ? Math.round(
        (earnedPoints / maximumPoints) * 100
      )
    : null;

  const essentialScore =
    essentialRequirements > 0
      ? Math.round(
          (
            (
              essentialMatched +
              essentialPartiallyMatched * 0.5
            ) / essentialRequirements
          ) * 100
        )
      : null;

  return {
    score,
    level: getMatchLevel(score),
    totalRequirements: uniqueRequirements.size,
    matchedRequirements,
    partiallyMatchedRequirements,
    notEvidencedRequirements,
    essentialRequirements,
    essentialMatched,
    essentialPartiallyMatched,
    essentialNotEvidenced,
    essentialScore,
    earnedPoints,
    maximumPoints,
  };
}
