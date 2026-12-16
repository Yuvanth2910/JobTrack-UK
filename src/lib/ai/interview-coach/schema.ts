import { z } from "zod";

export const INTERVIEW_LIMITS = {
  maxRoleLength: 150,
  maxCompanyLength: 150,
  maxJobDescriptionLength: 10000,
  minAnswerLength: 10,
  maxAnswerLength: 4000,
  maxQuestionLength: 1000,
  maxOutputTokens: 4096,
} as const;

export const INTERVIEW_TYPES = [
  "Technical",
  "Behavioural",
  "Mixed",
] as const;

export const INTERVIEW_LEVELS = [
  "Internship",
  "Graduate",
  "Entry-level",
  "Mid-level",
  "Senior",
] as const;

export const INTERVIEW_QUESTION_COUNTS = [
  3,
  5,
  10,
] as const;

export const interviewSetupSchema = z.object({
  jobTitle: z.string()
    .trim()
    .min(2)
    .max(INTERVIEW_LIMITS.maxRoleLength),

  company: z.string()
    .trim()
    .max(INTERVIEW_LIMITS.maxCompanyLength)
    .optional(),

  interviewType: z.enum(INTERVIEW_TYPES),

  experienceLevel: z.enum(INTERVIEW_LEVELS),

  questionCount: z.union([
    z.literal(3),
    z.literal(5),
    z.literal(10),
  ]),

  jobDescription: z.string()
    .trim()
    .max(INTERVIEW_LIMITS.maxJobDescriptionLength)
    .optional(),

  consent: z.literal(true),
}).strict();

export const interviewQuestionSchema = z.object({
  question: z.string()
    .trim()
    .min(10)
    .max(INTERVIEW_LIMITS.maxQuestionLength),

  category: z.enum([
    "Technical",
    "Behavioural",
  ]),

  topic: z.string()
    .trim()
    .min(1)
    .max(150),
}).strict();

export const interviewQuestionsSchema = z.object({
  questions: z.array(interviewQuestionSchema)
    .min(3)
    .max(10),
}).strict();

export const interviewAnswerInputSchema = z.object({
  jobTitle: z.string()
    .trim()
    .min(2)
    .max(INTERVIEW_LIMITS.maxRoleLength),

  experienceLevel: z.enum(INTERVIEW_LEVELS),

  question: interviewQuestionSchema,

  answer: z.string()
    .trim()
    .min(INTERVIEW_LIMITS.minAnswerLength)
    .max(INTERVIEW_LIMITS.maxAnswerLength),

  consent: z.literal(true),
}).strict();

const feedbackText = z.string()
  .trim()
  .min(1)
  .max(600);

export const interviewFeedbackSchema = z.object({
  score: z.number()
    .int()
    .min(0)
    .max(10),

  assessment: z.string()
    .trim()
    .min(1)
    .max(1200),

  strengths: z.array(feedbackText).max(5),

  improvementAreas: z.array(feedbackText).max(5),

  missingPoints: z.array(feedbackText).max(5),

  suggestedAnswer: z.string()
    .trim()
    .min(1)
    .max(2500),

  practiceTips: z.array(feedbackText).max(5),
}).strict();

export const interviewRequestSchema =
  z.discriminatedUnion("action", [
    z.object({
      action: z.literal("start"),
      setup: interviewSetupSchema,
    }).strict(),

    z.object({
      action: z.literal("evaluate"),
      input: interviewAnswerInputSchema,
    }).strict(),
  ]);

export type InterviewSetup = z.infer<
  typeof interviewSetupSchema
>;

export type InterviewQuestion = z.infer<
  typeof interviewQuestionSchema
>;

export type InterviewQuestions = z.infer<
  typeof interviewQuestionsSchema
>;

export type InterviewAnswerInput = z.infer<
  typeof interviewAnswerInputSchema
>;

export type InterviewFeedback = z.infer<
  typeof interviewFeedbackSchema
>;

export type InterviewRequest = z.infer<
  typeof interviewRequestSchema
>;

export interface InterviewAnswerRecord {
  question: InterviewQuestion;
  answer: string;
  feedback: InterviewFeedback;
}
