import { z } from "zod";

export const JOB_DESCRIPTION_LIMITS = {
  minDescriptionLength: 100,
  maxDescriptionLength: 10000,
  maxTitleLength: 150,
  maxCompanyLength: 150,
  maxOutputTokens: 4096,
} as const;

export const jobDescriptionInputSchema = z.object({
  jobTitle: z
    .string()
    .trim()
    .max(JOB_DESCRIPTION_LIMITS.maxTitleLength)
    .optional(),

  company: z
    .string()
    .trim()
    .max(JOB_DESCRIPTION_LIMITS.maxCompanyLength)
    .optional(),

  description: z
    .string()
    .trim()
    .min(
      JOB_DESCRIPTION_LIMITS.minDescriptionLength,
      "Enter a job description of at least 100 characters."
    )
    .max(
      JOB_DESCRIPTION_LIMITS.maxDescriptionLength,
      "Job description must not exceed 10,000 characters."
    ),

  consent: z.literal(true),
}).strict();

const shortText = z.string().trim().min(1).max(200);

const detailedText = z.string().trim().min(1).max(600);

const skillList = z.array(shortText).max(15);

const detailList = z.array(detailedText).max(10);

export const jobDescriptionAnalysisSchema = z.object({
  roleTitle: shortText,

  companyName: shortText.nullable(),

  roleSummary: z
    .string()
    .trim()
    .min(1)
    .max(1200),

  experienceLevel: z.enum([
    "Internship",
    "Graduate",
    "Entry-level",
    "Mid-level",
    "Senior",
    "Lead",
    "Not specified",
  ]),

  technicalSkills: z.object({
    essential: skillList,
    desirable: skillList,
    unspecified: skillList,
  }).strict(),

  softSkills: skillList,

  responsibilities: detailList,

  qualifications: z.object({
    essential: detailList,
    desirable: detailList,
    unspecified: detailList,
  }).strict(),

  employmentDetails: z.object({
    employmentType: shortText.nullable(),
    location: shortText.nullable(),
    workArrangement: shortText.nullable(),
    salary: shortText.nullable(),
    visaSponsorship: shortText.nullable(),
  }).strict(),

  interviewTopics: z.array(
    z.object({
      topic: shortText,
      reason: detailedText,
      sampleQuestion: detailedText,
    }).strict()
  ).max(6),

  preparationSteps: detailList,

  missingInformation: detailList,
}).strict();

export type JobDescriptionInput = z.infer<
  typeof jobDescriptionInputSchema
>;

export type JobDescriptionAnalysis = z.infer<
  typeof jobDescriptionAnalysisSchema
>;
