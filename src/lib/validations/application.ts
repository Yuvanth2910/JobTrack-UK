import { z } from "zod";

export const APPLICATION_STATUSES = [
  "Applied",
  "Under Review",
  "Interview",
  "Offer",
  "Rejected",
  "Withdrawn",
] as const;

export const EMPLOYMENT_TYPES = [
  "Full-time",
  "Part-time",
  "Internship",
  "Contract",
  "Placement",
] as const;

export const applicationSchema = z.object({
  company: z
    .string()
    .trim()
    .min(1, "Company name is required.")
    .max(150, "Company name is too long."),

  jobTitle: z
    .string()
    .trim()
    .min(1, "Job title is required.")
    .max(150, "Job title is too long."),

  location: z
    .string()
    .trim()
    .min(1, "Location is required.")
    .max(150, "Location is too long."),

  jobType: z.enum(EMPLOYMENT_TYPES, {
    error: "Please select a valid employment type.",
  }),

  applicationDate: z.iso.date({
    error: "Please enter a valid application date.",
  }),

  status: z.enum(APPLICATION_STATUSES, {
    error: "Please select a valid application status.",
  }),

  salary: z
    .string()
    .trim()
    .max(100, "Salary information is too long.")
    .optional(),

  jobUrl: z
    .string()
    .trim()
    .max(2048, "Job URL is too long.")
    .refine(
      (value) => {
        if (value === "") return true;

        try {
          const url = new URL(value);

          return url.protocol === "https:" || url.protocol === "http:";
        } catch {
          return false;
        }
      },
      {
        message: "Please enter a valid HTTP or HTTPS URL.",
      },
    )
    .optional(),

  notes: z
    .string()
    .trim()
    .max(5000, "Notes cannot exceed 5,000 characters.")
    .optional(),
});

export type ApplicationInput = z.infer<typeof applicationSchema>;

export type ApplicationStatus = (typeof APPLICATION_STATUSES)[number];

export type EmploymentType = (typeof EMPLOYMENT_TYPES)[number];
