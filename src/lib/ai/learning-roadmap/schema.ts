import { z } from "zod";

export const ROADMAP_LIMITS = {
  maxRoleLength: 150,
  maxSkillsLength: 3000,
  maxJobDescriptionLength: 10000,
  maxLearningGoalsLength: 3000,
  minWeeklyHours: 1,
  maxWeeklyHours: 40,
  maxOutputTokens: 8192,
} as const;

export const ROADMAP_LEVELS = [
  "Beginner",
  "Internship",
  "Graduate",
  "Entry-level",
  "Mid-level",
  "Senior",
] as const;

export const ROADMAP_DURATIONS = [
  4,
  8,
  12,
] as const;

export const SKILL_PRIORITIES = [
  "High",
  "Medium",
  "Low",
] as const;

export const SKILL_LEVELS = [
  "Beginner",
  "Intermediate",
  "Advanced",
] as const;

export const RESOURCE_TYPES = [
  "Documentation",
  "Course",
  "Tutorial",
  "Practice",
  "Book",
] as const;

export const roadmapInputSchema = z.object({
  jobTitle: z.string()
    .trim()
    .min(2)
    .max(ROADMAP_LIMITS.maxRoleLength),

  currentSkills: z.string()
    .trim()
    .max(ROADMAP_LIMITS.maxSkillsLength)
    .optional(),

  experienceLevel: z.enum(ROADMAP_LEVELS),

  duration: z.union([
    z.literal(4),
    z.literal(8),
    z.literal(12),
  ]),

  weeklyHours: z.number()
    .int()
    .min(ROADMAP_LIMITS.minWeeklyHours)
    .max(ROADMAP_LIMITS.maxWeeklyHours),

  jobDescription: z.string()
    .trim()
    .max(ROADMAP_LIMITS.maxJobDescriptionLength)
    .optional(),

  learningGoals: z.string()
    .trim()
    .max(ROADMAP_LIMITS.maxLearningGoalsLength)
    .optional(),

  consent: z.literal(true),
}).strict();

export const roadmapSkillGapSchema = z.object({
  skill: z.string().trim().min(1).max(150),

  priority: z.enum(SKILL_PRIORITIES),

  targetLevel: z.enum(SKILL_LEVELS),

  reason: z.string().trim().min(1).max(500),
}).strict();

export const roadmapResourceSchema = z.object({
  title: z.string().trim().min(1).max(200),

  provider: z.string().trim().min(1).max(150),

  type: z.enum(RESOURCE_TYPES),

  searchQuery: z.string().trim().min(1).max(300),
}).strict();

export const roadmapTaskSchema = z.object({
  title: z.string().trim().min(1).max(200),

  description: z.string().trim().min(1).max(500),

  estimatedHours: z.number()
    .min(0.5)
    .max(ROADMAP_LIMITS.maxWeeklyHours),
}).strict();

export const roadmapWeekSchema = z.object({
  week: z.number().int().min(1).max(12),

  title: z.string().trim().min(1).max(150),

  objective: z.string().trim().min(1).max(500),

  topics: z.array(
    z.string().trim().min(1).max(150)
  ).min(1).max(6),

  tasks: z.array(
    roadmapTaskSchema
  ).min(1).max(5),

  resources: z.array(
    roadmapResourceSchema
  ).max(3),

  milestone: z.string().trim().min(1).max(500),
}).strict();

export const roadmapProjectSchema = z.object({
  title: z.string().trim().min(1).max(150),

  description: z.string().trim().min(1).max(600),

  skills: z.array(
    z.string().trim().min(1).max(150)
  ).min(1).max(8),

  deliverables: z.array(
    z.string().trim().min(1).max(300)
  ).min(1).max(5),
}).strict();

export const roadmapResultSchema = z.object({
  title: z.string().trim().min(1).max(200),

  summary: z.string().trim().min(1).max(1000),

  existingStrengths: z.array(
    z.string().trim().min(1).max(300)
  ).max(10),

  skillGaps: z.array(
    roadmapSkillGapSchema
  ).max(12),

  weeks: z.array(
    roadmapWeekSchema
  ).min(4).max(12),

  projects: z.array(
    roadmapProjectSchema
  ).max(3),

  studyTips: z.array(
    z.string().trim().min(1).max(400)
  ).max(5),

  nextSteps: z.array(
    z.string().trim().min(1).max(400)
  ).min(1).max(5),
}).strict();

export type RoadmapInput =
  z.infer<typeof roadmapInputSchema>;

export type RoadmapResult =
  z.infer<typeof roadmapResultSchema>;

export type RoadmapWeek =
  z.infer<typeof roadmapWeekSchema>;

export type RoadmapTask =
  z.infer<typeof roadmapTaskSchema>;

export type RoadmapResource =
  z.infer<typeof roadmapResourceSchema>;

export type RoadmapSkillGap =
  z.infer<typeof roadmapSkillGapSchema>;

export type RoadmapProject =
  z.infer<typeof roadmapProjectSchema>;
