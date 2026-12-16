import { z } from "zod";

export const interviewQuestionsProviderSchema =
  z.object({
    questions: z.array(
      z.object({
        question: z.string(),

        category: z.enum([
          "Technical",
          "Behavioural",
        ]),

        topic: z.string(),
      })
    ),
  });

export const interviewFeedbackProviderSchema =
  z.object({
    score: z.number(),
    assessment: z.string(),
    strengths: z.array(z.string()),
    improvementAreas: z.array(z.string()),
    missingPoints: z.array(z.string()),
    suggestedAnswer: z.string(),
    practiceTips: z.array(z.string()),
  });
