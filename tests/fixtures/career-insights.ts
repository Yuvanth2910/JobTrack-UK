import type {
  ApplicationContext,
} from "@/lib/ai/application-context";

import {
  calculateDashboardStatistics,
} from "@/lib/dashboard/statistics";

import type {
  CareerInsightsInput,
  CareerInsightsResult,
} from "@/lib/ai/career-insights/schema";

export const input: CareerInsightsInput = {
  careerGoal: "Secure a graduate software engineering role.",
  consent: true,
};

export function createContext(
  empty = false
): ApplicationContext {
  const statusCounts = {
    Applied: empty ? 0 : 2,
    "Under Review": empty ? 0 : 1,
    Interview: empty ? 0 : 1,
    Offer: 0,
    Rejected: 0,
    Withdrawn: 0,
  };

  const applications: ApplicationContext["applications"] =
    empty
      ? []
      : [
          {
            companyName: "PRIVATE_COMPANY",
            jobTitle: "Graduate Software Engineer",
            location: "PRIVATE_LOCATION",
            employmentType: "Full-time",
            applicationDate: "2026-12-15",
            status: "Interview",
            daysSinceApplication: 1,
            followUpRecommended: false,
          },
          {
            companyName: "Example Company A",
            jobTitle: "Frontend Developer",
            location: "London",
            employmentType: "Full-time",
            applicationDate: "2026-12-12",
            status: "Applied",
            daysSinceApplication: 4,
            followUpRecommended: false,
          },
          {
            companyName: "Example Company B",
            jobTitle: "Software Developer",
            location: "London",
            employmentType: "Full-time",
            applicationDate: "2026-12-08",
            status: "Under Review",
            daysSinceApplication: 8,
            followUpRecommended: true,
          },
          {
            companyName: "Example Company C",
            jobTitle: "Junior Developer",
            location: "London",
            employmentType: "Full-time",
            applicationDate: "2026-12-06",
            status: "Applied",
            daysSinceApplication: 10,
            followUpRecommended: true,
          },
        ];

  return {
    asOfDate: "2026-12-16",
    summary: calculateDashboardStatistics(statusCounts),
    statusCounts,
    followUpCount: empty ? 0 : 2,
    applications,
    includedApplications: applications.length,
    omittedApplications: 0,
    followUpThresholdDays: 7,
  };
}

export function createInsights(): CareerInsightsResult {
  return {
    summary: "One tracked application is currently marked Interview.",

    strengths: [
      {
        title: "Interview opportunity",
        observation: "An application is currently marked Interview.",
        evidence: "Current interview count is 1.",
      },
    ],

    areasForImprovement: [
      {
        title: "Pending applications",
        observation: "Review appropriate follow-up opportunities.",
        evidence: "Two applications meet the follow-up threshold.",
      },
    ],

    recommendations: [
      {
        title: "Prepare for interviews",
        category: "Interview Preparation",
        priority: "High",
        reason: "One application is currently marked Interview.",
        action: "Practise relevant technical interview questions.",
      },
    ],

    weeklyActionPlan: [
      {
        day: 1,
        title: "Review applications",
        description: "Review current application statuses.",
        expectedOutcome: "An organised list of next actions.",
      },
      {
        day: 2,
        title: "Technical preparation",
        description: "Practise software engineering questions.",
        expectedOutcome: "Completed practice exercises.",
      },
    ],

    limitations: [
      "Current statuses do not represent historical transitions.",
      "The application sample is small.",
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
