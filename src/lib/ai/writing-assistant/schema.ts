import { z } from "zod";

export const WRITING_TYPES = [
  "Cover Letter",
  "Recruiter Email",
  "Follow-up Email",
  "Interview Thank You",
  "LinkedIn Message",
  "Professional Summary",
] as const;

export const WRITING_TONES = [
  "Professional",
  "Friendly",
  "Confident",
  "Formal",
] as const;

export const WRITING_LENGTHS = [
  "Short",
  "Medium",
  "Detailed",
] as const;

export const WRITING_LIMITS = {
  maxNameLength: 150,
  maxRoleLength: 150,
  maxCompanyLength: 150,
  maxRecipientLength: 150,
  maxSkillsLength: 3000,
  maxExperienceLength: 5000,
  maxJobDescriptionLength: 10000,
  maxAdditionalContextLength: 3000,
  maxSubjectLength: 200,
  maxContentLength: 10000,
  maxOutputTokens: 4096,
} as const;

export const writingInputSchema = z.object({
  writingType: z.enum(WRITING_TYPES),

  tone: z.enum(WRITING_TONES),

  length: z.enum(WRITING_LENGTHS),

  fullName: z.string()
    .trim()
    .max(WRITING_LIMITS.maxNameLength)
    .optional(),

  jobTitle: z.string()
    .trim()
    .min(2, "Enter a valid target job role.")
    .max(WRITING_LIMITS.maxRoleLength),

  company: z.string()
    .trim()
    .max(WRITING_LIMITS.maxCompanyLength)
    .optional(),

  recipientName: z.string()
    .trim()
    .max(WRITING_LIMITS.maxRecipientLength)
    .optional(),

  skills: z.string()
    .trim()
    .max(WRITING_LIMITS.maxSkillsLength)
    .optional(),

  experience: z.string()
    .trim()
    .max(WRITING_LIMITS.maxExperienceLength)
    .optional(),

  jobDescription: z.string()
    .trim()
    .max(WRITING_LIMITS.maxJobDescriptionLength)
    .optional(),

  additionalContext: z.string()
    .trim()
    .max(WRITING_LIMITS.maxAdditionalContextLength)
    .optional(),

  consent: z.literal(true),
}).strict();

export const writingResultSchema = z.object({
  subject: z.string()
    .trim()
    .min(1)
    .max(WRITING_LIMITS.maxSubjectLength)
    .nullable(),

  content: z.string()
    .trim()
    .min(10)
    .max(WRITING_LIMITS.maxContentLength),

  suggestions: z.array(
    z.string().trim().min(1).max(500)
  ).max(5),

  missingInformation: z.array(
    z.string().trim().min(1).max(300)
  ).max(8),
}).strict();

export type WritingType =
  typeof WRITING_TYPES[number];

export type WritingTone =
  typeof WRITING_TONES[number];

export type WritingLength =
  typeof WRITING_LENGTHS[number];

export type WritingInput =
  z.infer<typeof writingInputSchema>;

export type WritingResult =
  z.infer<typeof writingResultSchema>;
