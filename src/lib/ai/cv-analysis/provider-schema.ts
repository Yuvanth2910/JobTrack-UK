import { z } from "zod";

export const cvProviderSchema = z.object({
  professionalSummary: z.string(),

  experienceLevel: z.enum([
    "Student",
    "Graduate",
    "Entry-level",
    "Mid-level",
    "Senior",
    "Lead",
    "Not specified",
  ]),

  technicalSkills: z.array(z.string()),
  softSkills: z.array(z.string()),
  education: z.array(z.string()),
  workExperience: z.array(z.string()),
  projects: z.array(z.string()),
  certifications: z.array(z.string()),
  strengths: z.array(z.string()),
  improvementAreas: z.array(z.string()),
  missingInformation: z.array(z.string()),
  formattingRecommendations: z.array(z.string()),

  suggestedSummary: z.string(),

  jobMatch: z.object({
    targetRole: z.string(),
    summary: z.string(),

    requirements: z.array(
      z.object({
        requirement: z.string(),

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

        evidence: z.string().nullable(),
        recommendation: z.string(),
      })
    ),

    preparationSteps: z.array(z.string()),
  }).nullable(),
});
