import { describe, expect, it } from "vitest";

import {
  CV_ANALYSIS_LIMITS,
  cvAnalysisInputSchema,
  cvAnalysisSchema,
  cvRequirementSchema,
  type CVAnalysis,
  type CVRequirement,
} from "@/lib/ai/cv-analysis/schema";

import {
  calculateJobMatchScore,
  REQUIREMENT_WEIGHTS,
  EVIDENCE_CREDITS,
} from "@/lib/ai/cv-analysis/scoring";

const validInput = {
  cvText: "Computer Science graduate with experience in React, TypeScript and Node.js. Developed web applications using PostgreSQL and REST APIs.",
  consent: true,
};

function requirement(
  overrides: Partial<CVRequirement> = {}
): CVRequirement {
  return {
    requirement: "React",
    priority: "Essential",
    category: "Technical skill",
    status: "Matched",
    evidence: "React listed in technical skills.",
    recommendation: "Continue practising React.",
    ...overrides,
  };
}

const validAnalysis: CVAnalysis = {
  professionalSummary: "Computer Science graduate.",
  experienceLevel: "Graduate",
  technicalSkills: ["React", "TypeScript"],
  softSkills: ["Communication"],
  education: ["Computer Science degree"],
  workExperience: [],
  projects: ["Job application tracker"],
  certifications: [],
  strengths: ["Frontend development"],
  improvementAreas: ["Software testing"],
  missingInformation: [],
  formattingRecommendations: ["Use concise bullet points."],
  suggestedSummary: "Graduate software developer.",
  jobMatch: {
    targetRole: "Graduate Software Engineer",
    summary: "Relevant technical skills.",
    requirements: [requirement()],
    preparationSteps: ["Practise React interview questions."],
  },
};

describe("CV analysis limits", () => {
  it("defines the expected limits", () => {
    expect(CV_ANALYSIS_LIMITS).toEqual({
      minCVLength: 100,
      maxCVLength: 15000,
      minJobDescriptionLength: 100,
      maxJobDescriptionLength: 10000,
      maxTitleLength: 150,
      maxOutputTokens: 8192,
    });
  });
});

describe("CV analysis input schema", () => {
  it("accepts valid CV text", () => {
    expect(cvAnalysisInputSchema.safeParse(validInput).success)
      .toBe(true);
  });

  it.each([100, 15000])(
    "accepts CV length %i",
    (length) => {
      expect(cvAnalysisInputSchema.safeParse({
        ...validInput,
        cvText: "a".repeat(length),
      }).success).toBe(true);
    }
  );

  it.each([0, 99, 15001])(
    "rejects CV length %i",
    (length) => {
      expect(cvAnalysisInputSchema.safeParse({
        ...validInput,
        cvText: "a".repeat(length),
      }).success).toBe(false);
    }
  );

  it("trims CV text", () => {
    const result = cvAnalysisInputSchema.parse({
      ...validInput,
      cvText: `  ${validInput.cvText}  `,
    });

    expect(result.cvText).toBe(validInput.cvText);
  });

  it("rejects whitespace-only CV text", () => {
    expect(cvAnalysisInputSchema.safeParse({
      ...validInput,
      cvText: " ".repeat(200),
    }).success).toBe(false);
  });

  it.each([false, null, undefined, "true", 1])(
    "rejects invalid consent: %s",
    (consent) => {
      expect(cvAnalysisInputSchema.safeParse({
        ...validInput,
        consent,
      }).success).toBe(false);
    }
  );

  it("accepts an optional job title", () => {
    expect(cvAnalysisInputSchema.safeParse({
      ...validInput,
      jobTitle: "Graduate Developer",
    }).success).toBe(true);
  });

  it("accepts a 150-character title", () => {
    expect(cvAnalysisInputSchema.safeParse({
      ...validInput,
      jobTitle: "a".repeat(150),
    }).success).toBe(true);
  });

  it("rejects an oversized title", () => {
    expect(cvAnalysisInputSchema.safeParse({
      ...validInput,
      jobTitle: "a".repeat(151),
    }).success).toBe(false);
  });

  it.each([0, 100, 10000])(
    "accepts job description length %i",
    (length) => {
      expect(cvAnalysisInputSchema.safeParse({
        ...validInput,
        jobDescription: "a".repeat(length),
      }).success).toBe(true);
    }
  );

  it.each([1, 99, 10001])(
    "rejects job description length %i",
    (length) => {
      expect(cvAnalysisInputSchema.safeParse({
        ...validInput,
        jobDescription: "a".repeat(length),
      }).success).toBe(false);
    }
  );

  it("accepts an empty optional job description", () => {
    const result = cvAnalysisInputSchema.parse({
      ...validInput,
      jobDescription: "   ",
    });

    expect(result.jobDescription).toBe("");
  });

  it("rejects unknown input properties", () => {
    expect(cvAnalysisInputSchema.safeParse({
      ...validInput,
      userId: "another-user",
    }).success).toBe(false);
  });

  it("rejects non-string CV text", () => {
    expect(cvAnalysisInputSchema.safeParse({
      ...validInput,
      cvText: 123,
    }).success).toBe(false);
  });
});

describe("CV requirement schema", () => {
  it("accepts a valid matched requirement", () => {
    expect(cvRequirementSchema.safeParse(
      requirement()
    ).success).toBe(true);
  });

  it("accepts partial evidence", () => {
    expect(cvRequirementSchema.safeParse(
      requirement({ status: "Partially matched" })
    ).success).toBe(true);
  });

  it("accepts missing evidence with null", () => {
    expect(cvRequirementSchema.safeParse(
      requirement({
        status: "Not evidenced",
        evidence: null,
      })
    ).success).toBe(true);
  });

  it.each(["Matched", "Partially matched"] as const)(
    "rejects null evidence for %s",
    (status) => {
      expect(cvRequirementSchema.safeParse(
        requirement({ status, evidence: null })
      ).success).toBe(false);
    }
  );

  it("rejects evidence for unevidenced requirements", () => {
    expect(cvRequirementSchema.safeParse(
      requirement({ status: "Not evidenced" })
    ).success).toBe(false);
  });

  it("rejects blank evidence", () => {
    expect(cvRequirementSchema.safeParse(
      requirement({ evidence: "   " })
    ).success).toBe(false);
  });

  it("rejects invalid priority", () => {
    expect(cvRequirementSchema.safeParse({
      ...requirement(),
      priority: "Mandatory",
    }).success).toBe(false);
  });

  it("rejects invalid status", () => {
    expect(cvRequirementSchema.safeParse({
      ...requirement(),
      status: "Unknown",
    }).success).toBe(false);
  });

  it("rejects invalid category", () => {
    expect(cvRequirementSchema.safeParse({
      ...requirement(),
      category: "Unknown",
    }).success).toBe(false);
  });

  it("rejects empty requirement names", () => {
    expect(cvRequirementSchema.safeParse(
      requirement({ requirement: "" })
    ).success).toBe(false);
  });

  it("rejects oversized evidence", () => {
    expect(cvRequirementSchema.safeParse(
      requirement({ evidence: "a".repeat(601) })
    ).success).toBe(false);
  });

  it("rejects oversized recommendations", () => {
    expect(cvRequirementSchema.safeParse(
      requirement({ recommendation: "a".repeat(601) })
    ).success).toBe(false);
  });

  it("rejects unexpected properties", () => {
    expect(cvRequirementSchema.safeParse({
      ...requirement(),
      score: 100,
    }).success).toBe(false);
  });
});

describe("CV analysis output schema", () => {
  it("accepts a complete analysis", () => {
    expect(cvAnalysisSchema.safeParse(
      validAnalysis
    ).success).toBe(true);
  });

  it("accepts analysis without job comparison", () => {
    expect(cvAnalysisSchema.safeParse({
      ...validAnalysis,
      jobMatch: null,
    }).success).toBe(true);
  });

  it("rejects invalid experience levels", () => {
    expect(cvAnalysisSchema.safeParse({
      ...validAnalysis,
      experienceLevel: "Expert",
    }).success).toBe(false);
  });

  it("rejects blank professional summaries", () => {
    expect(cvAnalysisSchema.safeParse({
      ...validAnalysis,
      professionalSummary: " ",
    }).success).toBe(false);
  });

  it("rejects oversized professional summaries", () => {
    expect(cvAnalysisSchema.safeParse({
      ...validAnalysis,
      professionalSummary: "a".repeat(1201),
    }).success).toBe(false);
  });

  it("rejects oversized suggested summaries", () => {
    expect(cvAnalysisSchema.safeParse({
      ...validAnalysis,
      suggestedSummary: "a".repeat(1201),
    }).success).toBe(false);
  });

  it("accepts empty skill arrays", () => {
    expect(cvAnalysisSchema.safeParse({
      ...validAnalysis,
      technicalSkills: [],
      softSkills: [],
    }).success).toBe(true);
  });

  it("rejects more than 30 skills", () => {
    expect(cvAnalysisSchema.safeParse({
      ...validAnalysis,
      technicalSkills: Array(31).fill("React"),
    }).success).toBe(false);
  });

  it("rejects oversized skill names", () => {
    expect(cvAnalysisSchema.safeParse({
      ...validAnalysis,
      technicalSkills: ["a".repeat(201)],
    }).success).toBe(false);
  });

  it("rejects more than 10 projects", () => {
    expect(cvAnalysisSchema.safeParse({
      ...validAnalysis,
      projects: Array(11).fill("Project"),
    }).success).toBe(false);
  });

  it("rejects oversized detail items", () => {
    expect(cvAnalysisSchema.safeParse({
      ...validAnalysis,
      projects: ["a".repeat(601)],
    }).success).toBe(false);
  });

  it("accepts 25 job requirements", () => {
    expect(cvAnalysisSchema.safeParse({
      ...validAnalysis,
      jobMatch: {
        ...validAnalysis.jobMatch,
        requirements: Array.from(
          { length: 25 },
          (_, i) => requirement({
            requirement: `Skill ${i}`,
          })
        ),
      },
    }).success).toBe(true);
  });

  it("rejects more than 25 job requirements", () => {
    expect(cvAnalysisSchema.safeParse({
      ...validAnalysis,
      jobMatch: {
        ...validAnalysis.jobMatch,
        requirements: Array(26).fill(requirement()),
      },
    }).success).toBe(false);
  });

  it("rejects inconsistent nested evidence", () => {
    expect(cvAnalysisSchema.safeParse({
      ...validAnalysis,
      jobMatch: {
        ...validAnalysis.jobMatch,
        requirements: [
          requirement({ evidence: null }),
        ],
      },
    }).success).toBe(false);
  });

  it("rejects AI-generated numeric scores", () => {
    expect(cvAnalysisSchema.safeParse({
      ...validAnalysis,
      jobMatch: {
        ...validAnalysis.jobMatch,
        score: 100,
      },
    }).success).toBe(false);
  });

  it("rejects unexpected top-level properties", () => {
    expect(cvAnalysisSchema.safeParse({
      ...validAnalysis,
      atsScore: 100,
    }).success).toBe(false);
  });
});

describe("CV weighted scoring", () => {
  it("uses the expected requirement weights", () => {
    expect(REQUIREMENT_WEIGHTS).toEqual({
      Essential: 3,
      Desirable: 2,
      Unspecified: 1,
    });
  });

  it("uses the expected evidence credits", () => {
    expect(EVIDENCE_CREDITS).toEqual({
      Matched: 1,
      "Partially matched": 0.5,
      "Not evidenced": 0,
    });
  });

  it("returns insufficient information for no requirements", () => {
    expect(calculateJobMatchScore([])).toEqual({
      score: null,
      level: "Insufficient information",
      totalRequirements: 0,
      matchedRequirements: 0,
      partiallyMatchedRequirements: 0,
      notEvidencedRequirements: 0,
      essentialRequirements: 0,
      essentialMatched: 0,
      essentialPartiallyMatched: 0,
      essentialNotEvidenced: 0,
      essentialScore: null,
      earnedPoints: 0,
      maximumPoints: 0,
    });
  });

  it("returns 100 for a complete match", () => {
    const result = calculateJobMatchScore([
      requirement(),
    ]);

    expect(result.score).toBe(100);
    expect(result.essentialScore).toBe(100);
    expect(result.level).toBe("Strong evidence match");
  });

  it("returns zero for no supporting evidence", () => {
    const result = calculateJobMatchScore([
      requirement({
        status: "Not evidenced",
        evidence: null,
      }),
    ]);

    expect(result.score).toBe(0);
    expect(result.essentialScore).toBe(0);
    expect(result.level).toBe("Limited evidence match");
  });

  it("awards half credit for partial matches", () => {
    const result = calculateJobMatchScore([
      requirement({ status: "Partially matched" }),
    ]);

    expect(result.score).toBe(50);
    expect(result.earnedPoints).toBe(1.5);
    expect(result.maximumPoints).toBe(3);
    expect(result.essentialScore).toBe(50);
  });

  it("reproduces the live browser score of 81 percent", () => {
    const requirements = [
      ...[
        "React",
        "TypeScript",
        "REST APIs",
        "SQL",
        "Computer Science degree",
      ].map((name) => requirement({
        requirement: name,
      })),

      requirement({
        requirement: "Git",
        priority: "Desirable",
      }),

      ...["Docker", "AWS"].map((name) =>
        requirement({
          requirement: name,
          priority: "Desirable",
          status: "Not evidenced",
          evidence: null,
        })
      ),
    ];

    const result = calculateJobMatchScore(requirements);

    expect(result.score).toBe(81);
    expect(result.essentialScore).toBe(100);
    expect(result.earnedPoints).toBe(17);
    expect(result.maximumPoints).toBe(21);
    expect(result.totalRequirements).toBe(8);
    expect(result.matchedRequirements).toBe(6);
    expect(result.partiallyMatchedRequirements).toBe(0);
    expect(result.notEvidencedRequirements).toBe(2);
  });

  it("calculates mixed weighted evidence", () => {
    const result = calculateJobMatchScore([
      requirement(),
      requirement({
        requirement: "Docker",
        priority: "Desirable",
        status: "Partially matched",
      }),
      requirement({
        requirement: "AWS",
        priority: "Unspecified",
        status: "Not evidenced",
        evidence: null,
      }),
    ]);

    expect(result.earnedPoints).toBe(4);
    expect(result.maximumPoints).toBe(6);
    expect(result.score).toBe(67);
    expect(result.level).toBe("Moderate evidence match");
  });

  it("returns null essential score without essential requirements", () => {
    const result = calculateJobMatchScore([
      requirement({ priority: "Desirable" }),
    ]);

    expect(result.score).toBe(100);
    expect(result.essentialScore).toBeNull();
    expect(result.essentialRequirements).toBe(0);
  });

  it("counts essential evidence statuses correctly", () => {
    const result = calculateJobMatchScore([
      requirement(),
      requirement({
        requirement: "SQL",
        status: "Partially matched",
      }),
      requirement({
        requirement: "AWS",
        status: "Not evidenced",
        evidence: null,
      }),
    ]);

    expect(result.essentialRequirements).toBe(3);
    expect(result.essentialMatched).toBe(1);
    expect(result.essentialPartiallyMatched).toBe(1);
    expect(result.essentialNotEvidenced).toBe(1);
    expect(result.essentialScore).toBe(50);
  });

  it.each([
    [80, "Strong evidence match"],
    [79, "Moderate evidence match"],
    [60, "Moderate evidence match"],
    [59, "Limited evidence match"],
  ] as const)(
    "classifies score %i correctly",
    (score, level) => {
      const requirements = Array.from(
        { length: 100 },
        (_, index) => requirement({
          requirement: `Skill ${index}`,
          priority: "Unspecified",
          status: index < score
            ? "Matched"
            : "Not evidenced",
          evidence: index < score
            ? "Supporting evidence."
            : null,
        })
      );

      const result = calculateJobMatchScore(requirements);

      expect(result.score).toBe(score);
      expect(result.level).toBe(level);
    }
  );

  it("deduplicates identical requirements", () => {
    const result = calculateJobMatchScore([
      requirement(),
      requirement(),
    ]);

    expect(result.totalRequirements).toBe(1);
    expect(result.maximumPoints).toBe(3);
  });

  it("normalises case and whitespace", () => {
    const result = calculateJobMatchScore([
      requirement({ requirement: "REST API" }),
      requirement({ requirement: " rest   api " }),
    ]);

    expect(result.totalRequirements).toBe(1);
  });

  it("retains the highest duplicate priority", () => {
    const result = calculateJobMatchScore([
      requirement({ priority: "Desirable" }),
      requirement({ priority: "Essential" }),
    ]);

    expect(result.maximumPoints).toBe(3);
    expect(result.essentialRequirements).toBe(1);
  });

  it("retains the most conservative duplicate evidence", () => {
    const result = calculateJobMatchScore([
      requirement(),
      requirement({
        priority: "Desirable",
        status: "Not evidenced",
        evidence: null,
      }),
    ]);

    expect(result.totalRequirements).toBe(1);
    expect(result.score).toBe(0);
    expect(result.maximumPoints).toBe(3);
    expect(result.essentialNotEvidenced).toBe(1);
  });

  it("handles duplicate requirements independently of order", () => {
    const requirements = [
      requirement({ priority: "Unspecified" }),
      requirement({
        priority: "Essential",
        status: "Partially matched",
      }),
      requirement({
        priority: "Desirable",
        status: "Not evidenced",
        evidence: null,
      }),
    ];

    expect(calculateJobMatchScore(requirements)).toEqual(
      calculateJobMatchScore([...requirements].reverse())
    );
  });

  it("does not mutate input requirements", () => {
    const requirements = [
      requirement(),
      requirement({
        status: "Partially matched",
      }),
    ];

    const snapshot = structuredClone(requirements);

    calculateJobMatchScore(requirements);

    expect(requirements).toEqual(snapshot);
  });
});
