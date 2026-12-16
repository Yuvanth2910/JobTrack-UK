import { z } from "zod";

import {
  INSIGHT_CATEGORIES,
  INSIGHT_PRIORITIES,
} from "./schema";

const findingProviderSchema = z.object({
  title: z.string(),
  observation: z.string(),
  evidence: z.string(),
});

export const careerInsightsProviderSchema = z.object({
  summary: z.string(),

  strengths: z.array(
    findingProviderSchema
  ),

  areasForImprovement: z.array(
    findingProviderSchema
  ),

  recommendations: z.array(
    z.object({
      title: z.string(),
      category: z.enum(INSIGHT_CATEGORIES),
      priority: z.enum(INSIGHT_PRIORITIES),
      reason: z.string(),
      action: z.string(),
    })
  ),

  weeklyActionPlan: z.array(
    z.object({
      day: z.number(),
      title: z.string(),
      description: z.string(),
      expectedOutcome: z.string(),
    })
  ),

  limitations: z.array(z.string()),
});
