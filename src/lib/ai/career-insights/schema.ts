import { z } from "zod";

export const INSIGHTS_LIMITS = {
  maxGoalLength: 2000,
  maxOutputTokens: 4096,
} as const;

export const INSIGHT_PRIORITIES = [
  "High",
  "Medium",
  "Low",
] as const;

export const INSIGHT_CATEGORIES = [
  "Application Strategy",
  "Follow-up",
  "Interview Preparation",
  "CV Improvement",
  "Skill Development",
  "Career Planning",
] as const;

export const careerInsightsInputSchema = z.object({
  careerGoal: z.string()
    .trim()
    .max(INSIGHTS_LIMITS.maxGoalLength)
    .optional(),

  consent: z.literal(true),
}).strict();

export const insightFindingSchema = z.object({
  title: z.string().trim().min(1).max(150),

  observation: z.string().trim().min(1).max(600),

  evidence: z.string().trim().min(1).max(500),
}).strict();

export const insightRecommendationSchema = z.object({
  title: z.string().trim().min(1).max(150),

  category: z.enum(INSIGHT_CATEGORIES),

  priority: z.enum(INSIGHT_PRIORITIES),

  reason: z.string().trim().min(1).max(500),

  action: z.string().trim().min(1).max(600),
}).strict();

export const insightActionSchema = z.object({
  day: z.number().int().min(1).max(7),

  title: z.string().trim().min(1).max(150),

  description: z.string().trim().min(1).max(500),

  expectedOutcome: z.string().trim().min(1).max(300),
}).strict();

export const careerInsightsResultSchema = z.object({
  summary: z.string().trim().min(1).max(1500),

  strengths: z.array(
    insightFindingSchema
  ).max(5),

  areasForImprovement: z.array(
    insightFindingSchema
  ).max(5),

  recommendations: z.array(
    insightRecommendationSchema
  ).min(1).max(8),

  weeklyActionPlan: z.array(
    insightActionSchema
  ).min(1).max(7),

  limitations: z.array(
    z.string().trim().min(1).max(400)
  ).min(1).max(5),
}).strict();

export type CareerInsightsInput =
  z.infer<typeof careerInsightsInputSchema>;

export type CareerInsightsResult =
  z.infer<typeof careerInsightsResultSchema>;

export type InsightFinding =
  z.infer<typeof insightFindingSchema>;

export type InsightRecommendation =
  z.infer<typeof insightRecommendationSchema>;

export type InsightAction =
  z.infer<typeof insightActionSchema>;
