import type {
  InterviewSetup,
  InterviewQuestion,
  InterviewFeedback,
  InterviewAnswerInput,
} from "@/lib/ai/interview-coach/schema";

export const setup: InterviewSetup = {
  jobTitle: "Graduate Software Engineer",
  company: "Example Company",
  interviewType: "Mixed",
  experienceLevel: "Graduate",
  questionCount: 3,
  jobDescription: "React and TypeScript developer role.",
  consent: true,
};

export const questions: InterviewQuestion[] = [
  {
    question: "Explain how React components work.",
    category: "Technical",
    topic: "React",
  },
  {
    question: "How would you design a REST API?",
    category: "Technical",
    topic: "REST APIs",
  },
  {
    question: "Describe how you approach teamwork.",
    category: "Behavioural",
    topic: "Teamwork",
  },
];

export const feedback: InterviewFeedback = {
  score: 8,
  assessment: "A clear and relevant answer.",
  strengths: ["Clear explanation"],
  improvementAreas: ["Include examples"],
  missingPoints: ["Practical implementation"],
  suggestedAnswer: "React components are reusable UI units.",
  practiceTips: ["Practise React fundamentals"],
};

export const answerInput: InterviewAnswerInput = {
  jobTitle: setup.jobTitle,
  experienceLevel: setup.experienceLevel,
  question: questions[0],
  answer: "React components are reusable parts of a user interface.",
  consent: true,
};

export const metadata = {
  model: "gemini-3.1-flash-lite",
  usage: {
    inputTokens: 100,
    outputTokens: 200,
    totalTokens: 300,
  },
  durationMs: 100,
};
