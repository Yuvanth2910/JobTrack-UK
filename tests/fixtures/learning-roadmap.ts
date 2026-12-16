import type {
  RoadmapInput,
  RoadmapResult,
} from "@/lib/ai/learning-roadmap/schema";

export const input: RoadmapInput = {
  jobTitle: "Graduate Software Engineer",
  currentSkills: "React, TypeScript, SQL and Git",
  experienceLevel: "Graduate",
  duration: 4,
  weeklyHours: 10,
  jobDescription: "Graduate developer with testing and API skills.",
  learningGoals: "Improve algorithms and backend development.",
  consent: true,
};

export function createRoadmap(
  duration = 4
): RoadmapResult {
  return {
    title: "Software Engineering Roadmap",
    summary: "Develop practical software engineering skills.",

    existingStrengths: [
      "React",
      "TypeScript",
    ],

    skillGaps: [
      {
        skill: "Automated Testing",
        priority: "High",
        targetLevel: "Intermediate",
        reason: "Testing experience is not evidenced.",
      },
    ],

    weeks: Array.from(
      { length: duration },
      (_, index) => ({
        week: index + 1,
        title: `Learning module ${index + 1}`,
        objective: "Develop practical engineering skills.",
        topics: ["Software development"],
        tasks: [
          {
            title: "Study fundamentals",
            description: "Review relevant documentation.",
            estimatedHours: 4,
          },
          {
            title: "Practical exercises",
            description: "Implement and test an example.",
            estimatedHours: 6,
          },
        ],
        resources: [
          {
            title: "TypeScript Handbook",
            provider: "TypeScript",
            type: "Documentation",
            searchQuery: "official TypeScript handbook",
          },
        ],
        milestone: "Complete the practical exercises.",
      })
    ),

    projects: [
      {
        title: "REST API Project",
        description: "Build and test a REST API.",
        skills: ["TypeScript", "SQL"],
        deliverables: [
          "GitHub repository",
          "Automated tests",
        ],
      },
    ],

    studyTips: [
      "Practise consistently.",
    ],

    nextSteps: [
      "Begin the first learning module.",
    ],
  };
}

export const metadata = {
  model: "gemini-3.1-flash-lite",
  usage: {
    inputTokens: 100,
    outputTokens: 200,
    totalTokens: 300,
  },
  durationMs: 100,
};
