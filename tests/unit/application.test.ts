import { describe, expect, it } from "vitest";

import {
  applicationSchema,
  APPLICATION_STATUSES,
  EMPLOYMENT_TYPES,
} from "@/lib/validations/application";

const validApplication = {
  company: "Microsoft",
  jobTitle: "Junior Software Engineer",
  location: "London, UK",
  jobType: "Full-time",
  applicationDate: "2026-12-13",
  status: "Applied",
  salary: "£30,000 per year",
  jobUrl: "https://example.com/jobs/123",
  notes: "Application submitted successfully.",
};

describe("Application validation", () => {
  describe("Valid applications", () => {
    it("accepts a complete valid application", () => {
      const result = applicationSchema.safeParse(validApplication);

      expect(result.success).toBe(true);
    });

    it("accepts an application without optional fields", () => {
      const result = applicationSchema.safeParse({
        company: validApplication.company,
        jobTitle: validApplication.jobTitle,
        location: validApplication.location,
        jobType: validApplication.jobType,
        applicationDate: validApplication.applicationDate,
        status: validApplication.status,
      });

      expect(result.success).toBe(true);
    });

    it("accepts empty optional fields", () => {
      const result = applicationSchema.safeParse({
        ...validApplication,
        salary: "",
        jobUrl: "",
        notes: "",
      });

      expect(result.success).toBe(true);
    });

    it("trims unnecessary whitespace", () => {
      const result = applicationSchema.parse({
        ...validApplication,
        company: "  Microsoft  ",
        jobTitle: "  Software Engineer  ",
        location: "  London  ",
        salary: "  £30,000  ",
        jobUrl: "  https://example.com  ",
        notes: "  Interview scheduled  ",
      });

      expect(result.company).toBe("Microsoft");
      expect(result.jobTitle).toBe("Software Engineer");
      expect(result.location).toBe("London");
      expect(result.salary).toBe("£30,000");
      expect(result.jobUrl).toBe("https://example.com");
      expect(result.notes).toBe("Interview scheduled");
    });
  });

  describe("Required fields", () => {
    it.each(["company", "jobTitle", "location"])(
      "rejects an empty %s",
      (field) => {
        const result = applicationSchema.safeParse({
          ...validApplication,
          [field]: "",
        });

        expect(result.success).toBe(false);
      },
    );

    it.each(["company", "jobTitle", "location"])(
      "rejects whitespace-only %s",
      (field) => {
        const result = applicationSchema.safeParse({
          ...validApplication,
          [field]: "   ",
        });

        expect(result.success).toBe(false);
      },
    );

    it.each([
      "company",
      "jobTitle",
      "location",
      "jobType",
      "applicationDate",
      "status",
    ])("rejects a missing %s", (field) => {
      const result = applicationSchema.safeParse({
        ...validApplication,
        [field]: undefined,
      });

      expect(result.success).toBe(false);
    });
  });

  describe("Application statuses", () => {
    it.each(APPLICATION_STATUSES)(
      "accepts the %s status",
      (status) => {
        const result = applicationSchema.safeParse({
          ...validApplication,
          status,
        });

        expect(result.success).toBe(true);
      },
    );

    it("rejects an unsupported application status", () => {
      const result = applicationSchema.safeParse({
        ...validApplication,
        status: "Unknown",
      });

      expect(result.success).toBe(false);
    });
  });

  describe("Employment types", () => {
    it.each(EMPLOYMENT_TYPES)(
      "accepts the %s employment type",
      (jobType) => {
        const result = applicationSchema.safeParse({
          ...validApplication,
          jobType,
        });

        expect(result.success).toBe(true);
      },
    );

    it("rejects an unsupported employment type", () => {
      const result = applicationSchema.safeParse({
        ...validApplication,
        jobType: "Unknown",
      });

      expect(result.success).toBe(false);
    });
  });

  describe("Application dates", () => {
    it.each([
      "2026-12-13",
      "2026-01-01",
      "2024-02-29",
    ])("accepts the valid date %s", (applicationDate) => {
      const result = applicationSchema.safeParse({
        ...validApplication,
        applicationDate,
      });

      expect(result.success).toBe(true);
    });

    it.each([
      "",
      "13/12/2026",
      "not-a-date",
      "2026-13-01",
      "2026-02-30",
      "2025-02-29",
      "2026-12-13T10:00:00Z",
    ])("rejects the invalid date %s", (applicationDate) => {
      const result = applicationSchema.safeParse({
        ...validApplication,
        applicationDate,
      });

      expect(result.success).toBe(false);
    });
  });

  describe("Job URL validation", () => {
    it.each([
      "https://example.com/jobs",
      "http://example.com/jobs",
      "https://example.com/jobs?id=123",
      "",
    ])("accepts the permitted URL %s", (jobUrl) => {
      const result = applicationSchema.safeParse({
        ...validApplication,
        jobUrl,
      });

      expect(result.success).toBe(true);
    });

    it.each([
      "not-a-url",
      "example.com",
      "javascript:alert(1)",
      "ftp://example.com",
      "file:///etc/passwd",
      "data:text/html,test",
      "mailto:test@example.com",
    ])("rejects the invalid or unsupported URL %s", (jobUrl) => {
      const result = applicationSchema.safeParse({
        ...validApplication,
        jobUrl,
      });

      expect(result.success).toBe(false);
    });
  });

  describe("Character limits", () => {
    it.each([
      { field: "company", limit: 150 },
      { field: "jobTitle", limit: 150 },
      { field: "location", limit: 150 },
      { field: "salary", limit: 100 },
      { field: "notes", limit: 5000 },
    ])(
      "accepts $field at its maximum length",
      ({ field, limit }) => {
        const result = applicationSchema.safeParse({
          ...validApplication,
          [field]: "a".repeat(limit),
        });

        expect(result.success).toBe(true);
      },
    );

    it.each([
      { field: "company", limit: 150 },
      { field: "jobTitle", limit: 150 },
      { field: "location", limit: 150 },
      { field: "salary", limit: 100 },
      { field: "notes", limit: 5000 },
    ])(
      "rejects $field above its maximum length",
      ({ field, limit }) => {
        const result = applicationSchema.safeParse({
          ...validApplication,
          [field]: "a".repeat(limit + 1),
        });

        expect(result.success).toBe(false);
      },
    );

    it("accepts a URL of exactly 2048 characters", () => {
      const prefix = "https://example.com/";
      const jobUrl = prefix + "a".repeat(2048 - prefix.length);

      const result = applicationSchema.safeParse({
        ...validApplication,
        jobUrl,
      });

      expect(result.success).toBe(true);
    });

    it("rejects a URL exceeding 2048 characters", () => {
      const prefix = "https://example.com/";
      const jobUrl = prefix + "a".repeat(2049 - prefix.length);

      const result = applicationSchema.safeParse({
        ...validApplication,
        jobUrl,
      });

      expect(result.success).toBe(false);
    });
  });
});
