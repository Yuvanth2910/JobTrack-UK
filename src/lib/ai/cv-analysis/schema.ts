import { z } from "zod";

export const CV_ANALYSIS_LIMITS = {
  minCVLength: 100,
  maxCVLength: 15000,
  minJobDescriptionLength: 100,
  maxJobDescriptionLength: 10000,
  maxTitleLength: 150,
  maxOutputTokens: 8192,
} as const;

export const cvAnalysisInputSchema = z.object({
  cvText: z
    .string()
    .trim()
    .min(CV_ANALYSIS_LIMITS.minCVLength)
    .max(CV_ANALYSIS_LIMITS.maxCVLength),

  jobTitle: z
    .string()
    .trim()
    .max(CV_ANALYSIS_LIMITS.maxTitleLength)
    .optional(),

  jobDescription: z
    .string()
    .trim()
    .max(CV_ANALYSIS_LIMITS.maxJobDescriptionLength)
    .optional()
    .refine(
      (value) =>
        !value ||
        value.length >=
          CV_ANALYSIS_LIMITS.minJobDescriptionLength,
      {
        message:
          "Enter a job description of at least 100 characters.",
      }
    ),

  consent: z.literal(true),
}).strict();

const shortText = z
  .string()
  .trim()
  .min(1)
  .max(200);

const detailedText = z
  .string()
  .trim()
  .min(1)
  .max(600);

const detailList = z.array(detailedText).max(10);

const skillList = z.array(shortText).max(30);

export const cvRequirementSchema = z.object({
  requirement: shortText,

  priority: z.enum([
    "Essential",
    "Desirable",
    "Unspecified",
  ]),

  category: z.enum([
    "Technical skill",
    "Soft skill",
    "Experience",
    "Education",
    "Qualification",
    "Other",
  ]),

  status: z.enum([
    "Matched",
    "Partially matched",
    "Not evidenced",
  ]),

  evidence: detailedText.nullable(),

  recommendation: detailedText,
}).strict().superRefine((value, context) => {
  if (
    value.status !== "Not evidenced" &&
    value.evidence === null
  ) {
    context.addIssue({
      code: "custom",
      path: ["evidence"],
      message: "Matched requirements need CV evidence.",
    });
  }

  if (
    value.status === "Not evidenced" &&
    value.evidence !== null
  ) {
    context.addIssue({
      code: "custom",
      path: ["evidence"],
      message: "Unevidenced requirements must have null evidence.",
    });
  }
});

export const cvAnalysisSchema = z.object({
  professionalSummary: z
    .string()
    .trim()
    .min(1)
    .max(1200),

  experienceLevel: z.enum([
    "Student",
    "Graduate",
    "Entry-level",
    "Mid-level",
    "Senior",
    "Lead",
    "Not specified",
  ]),

  technicalSkills: skillList,

  softSkills: skillList,

  education: detailList,

  workExperience: detailList,

  projects: detailList,

  certifications: detailList,

  strengths: detailList,

  improvementAreas: detailList,

  missingInformation: detailList,

  formattingRecommendations: detailList,

  suggestedSummary: z
    .string()
    .trim()
    .min(1)
    .max(1200),

  jobMatch: z.object({
    targetRole: shortText,

    summary: z
      .string()
      .trim()
      .min(1)
      .max(1200),

    requirements: z
      .array(cvRequirementSchema)
      .max(25),

    preparationSteps: detailList,
  }).strict().nullable(),
}).strict();

export type CVAnalysisInput = z.infer<
  typeof cvAnalysisInputSchema
>;

export type CVAnalysis = z.infer<
  typeof cvAnalysisSchema
>;

export type CVRequirement = z.infer<
  typeof cvRequirementSchema
>;
