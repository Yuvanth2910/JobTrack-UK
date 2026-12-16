import type {
  ApplicationContext,
} from "@/lib/ai/application-context";

export function buildCareerInsightsSnapshot(
  context: ApplicationContext
) {
  return {
    asOfDate: context.asOfDate,

    summary: {
      ...context.summary,
    },

    statusCounts: {
      ...context.statusCounts,
    },

    followUpCount: context.followUpCount,

    followUpThresholdDays:
      context.followUpThresholdDays,

    includedApplications:
      context.includedApplications,

    omittedApplications:
      context.omittedApplications,

    recentApplications:
      context.applications.map((application) => ({
        jobTitle: application.jobTitle,

        employmentType: application.employmentType,

        status: application.status,

        daysSinceApplication:
          application.daysSinceApplication,

        followUpRecommended:
          application.followUpRecommended,
      })),
  };
}

export function buildCareerInsightsOverview(
  context: ApplicationContext
) {
  return {
    asOfDate: context.asOfDate,

    summary: {
      ...context.summary,
    },

    statusCounts: {
      ...context.statusCounts,
    },

    followUpCount: context.followUpCount,

    followUpThresholdDays:
      context.followUpThresholdDays,

    includedApplications:
      context.includedApplications,

    omittedApplications:
      context.omittedApplications,
  };
}

export type CareerInsightsSnapshot =
  ReturnType<typeof buildCareerInsightsSnapshot>;

export type CareerInsightsOverview =
  ReturnType<typeof buildCareerInsightsOverview>;
