import "server-only";

import { z } from "zod";

import { createClient } from "@/lib/supabase/server";

import {
  APPLICATION_STATUSES,
  EMPLOYMENT_TYPES,
} from "@/lib/validations/application";

import {
  calculateDashboardStatistics,
} from "@/lib/dashboard/statistics";

import {
  calculateDaysSinceApplication,
  FOLLOW_UP_DAYS,
} from "@/lib/notifications/statistics";

import {
  getLondonDate,
} from "@/lib/analytics/statistics";

import type {
  ApplicationStatusCounts,
} from "@/lib/types/dashboard";

export const APPLICATION_CONTEXT_LIMITS = {
  maxApplications: 30,
  maxTextLength: 150,
  followUpDays: FOLLOW_UP_DAYS,
} as const;

const applicationSchema = z.object({
  company_name: z.string().trim().min(1).max(150),
  job_title: z.string().trim().min(1).max(150),
  location: z.string().max(150).nullable(),
  employment_type: z.enum(EMPLOYMENT_TYPES).nullable(),
  application_date: z.iso.date(),
  status: z.enum(APPLICATION_STATUSES),
});

const countSchema = z.number().int().nonnegative();

type ContextApplication = {
  companyName: string;
  jobTitle: string;
  location: string | null;
  employmentType: string | null;
  applicationDate: string;
  status: string;
  daysSinceApplication: number;
  followUpRecommended: boolean;
};

export interface ApplicationContext {
  asOfDate: string;
  summary: ReturnType<typeof calculateDashboardStatistics>;
  statusCounts: ApplicationStatusCounts;
  followUpCount: number;
  applications: ContextApplication[];
  includedApplications: number;
  omittedApplications: number;
  followUpThresholdDays: number;
}

export type ApplicationContextResult =
  | {
      success: true;
      context: ApplicationContext;
    }
  | {
      success: false;
      message: string;
    };

function contextFailure(): ApplicationContextResult {
  return {
    success: false,
    message: "Unable to load your application context.",
  };
}

export async function getApplicationContext(
  supabase: Awaited<ReturnType<typeof createClient>>,
  userId: string,
  now: Date = new Date()
): Promise<ApplicationContextResult> {
  const validatedUser = z.uuid().safeParse(userId);

  if (!validatedUser.success) {
    return contextFailure();
  }

  try {
    const today = getLondonDate(now);

    const cutoff = new Date(
      today + "T00:00:00.000Z"
    );

    cutoff.setUTCDate(
      cutoff.getUTCDate() - FOLLOW_UP_DAYS
    );

    const followUpDate =
      cutoff.toISOString().slice(0, 10);

    const [
      statusResults,
      followUpResult,
      applicationResult,
    ] = await Promise.all([
      Promise.all(
        APPLICATION_STATUSES.map(async (status) => {
          const result = await supabase
            .from("applications")
            .select("status", {
              count: "exact",
              head: true,
            })
            .eq("user_id", validatedUser.data)
            .eq("status", status);

          return {
            status,
            count: result.count,
            error: result.error,
          };
        })
      ),

      Promise.resolve().then(() => supabase
        .from("applications")
        .select("status", {
          count: "exact",
          head: true,
        })
        .eq("user_id", validatedUser.data)
        .in("status", ["Applied", "Under Review"])
        .lte("application_date", followUpDate)),

      Promise.resolve().then(() => supabase
        .from("applications")
        .select(
          "company_name, job_title, location, employment_type, application_date, status"
        )
        .eq("user_id", validatedUser.data)
        .order("application_date", {
          ascending: false,
        })
        .order("created_at", {
          ascending: false,
        })
        .order("id", {
          ascending: false,
        })
        .limit(
          APPLICATION_CONTEXT_LIMITS.maxApplications
        )),
    ]);

    if (
      statusResults.some((result) => result.error) ||
      followUpResult.error ||
      applicationResult.error
    ) {
      return contextFailure();
    }

    const statusCounts: ApplicationStatusCounts = {
      Applied: 0,
      "Under Review": 0,
      Interview: 0,
      Offer: 0,
      Rejected: 0,
      Withdrawn: 0,
    };

    for (const result of statusResults) {
      const count = countSchema.safeParse(
        result.count
      );

      if (!count.success) {
        return contextFailure();
      }

      statusCounts[result.status] = count.data;
    }

    const followUpCount = countSchema.safeParse(
      followUpResult.count
    );

    const parsedApplications = z
      .array(applicationSchema)
      .max(APPLICATION_CONTEXT_LIMITS.maxApplications)
      .safeParse(applicationResult.data);

    if (
      !followUpCount.success ||
      !parsedApplications.success
    ) {
      return contextFailure();
    }

    const summary =
      calculateDashboardStatistics(statusCounts);

    if (
      parsedApplications.data.length >
        summary.totalApplications ||
      followUpCount.data > summary.awaitingResponse
    ) {
      return contextFailure();
    }

    const applications =
      parsedApplications.data.map((application) => {
        const days = calculateDaysSinceApplication(
          application.application_date,
          now
        );

        const awaitingResponse =
          application.status === "Applied" ||
          application.status === "Under Review";

        return {
          companyName: application.company_name,
          jobTitle: application.job_title,
          location: application.location,
          employmentType: application.employment_type,
          applicationDate: application.application_date,
          status: application.status,
          daysSinceApplication: days,
          followUpRecommended:
            awaitingResponse &&
            application.application_date <= today &&
            days >= FOLLOW_UP_DAYS,
        };
      });

    return {
      success: true,
      context: {
        asOfDate: today,
        summary,
        statusCounts,
        followUpCount: followUpCount.data,
        applications,
        includedApplications: applications.length,
        omittedApplications:
          summary.totalApplications -
          applications.length,
        followUpThresholdDays: FOLLOW_UP_DAYS,
      },
    };
  } catch {
    return contextFailure();
  }
}
