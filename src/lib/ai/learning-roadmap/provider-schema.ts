import { z } from "zod";

import {
  SKILL_PRIORITIES,
  SKILL_LEVELS,
  RESOURCE_TYPES,
} from "./schema";

export const roadmapProviderSchema = z.object({
  title: z.string(),

  summary: z.string(),

  existingStrengths: z.array(z.string()),

  skillGaps: z.array(
    z.object({
      skill: z.string(),
      priority: z.enum(SKILL_PRIORITIES),
      targetLevel: z.enum(SKILL_LEVELS),
      reason: z.string(),
    })
  ),

  weeks: z.array(
    z.object({
      week: z.number(),

      title: z.string(),

      objective: z.string(),

      topics: z.array(z.string()),

      tasks: z.array(
        z.object({
          title: z.string(),
          description: z.string(),
          estimatedHours: z.number(),
        })
      ),

      resources: z.array(
        z.object({
          title: z.string(),
          provider: z.string(),
          type: z.enum(RESOURCE_TYPES),
          searchQuery: z.string(),
        })
      ),

      milestone: z.string(),
    })
  ),

  projects: z.array(
    z.object({
      title: z.string(),
      description: z.string(),
      skills: z.array(z.string()),
      deliverables: z.array(z.string()),
    })
  ),

  studyTips: z.array(z.string()),

  nextSteps: z.array(z.string()),
});
