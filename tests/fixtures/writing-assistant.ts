import type {
  WritingInput,
  WritingResult,
} from "@/lib/ai/writing-assistant/schema";

export const input: WritingInput = {
  writingType: "Recruiter Email",
  tone: "Professional",
  length: "Medium",
  fullName: "Alex Taylor",
  jobTitle: "Graduate Software Engineer",
  company: "Example Technologies",
  recipientName: "Hiring Manager",
  skills: "React, TypeScript, PostgreSQL",
  experience: "Developed a full-stack application.",
  jobDescription: "Graduate developer with React skills.",
  additionalContext: "Interested in UK graduate roles.",
  consent: true,
};

export const writing: WritingResult = {
  subject: "Graduate Software Engineer opportunity",
  content:
    "Dear Hiring Manager,\n\nI am interested in your graduate software engineering opportunity.\n\nKind regards,\nAlex Taylor",
  suggestions: ["Include a portfolio link."],
  missingInformation: ["Portfolio URL"],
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
