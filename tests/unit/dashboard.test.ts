import { describe, expect, it } from "vitest";

import {
  calculateDashboardStatistics,
} from "@/lib/dashboard/statistics";

import type {
  ApplicationStatusCounts,
} from "@/lib/types/dashboard";

const emptyCounts: ApplicationStatusCounts = {
  Applied: 0,
  "Under Review": 0,
  Interview: 0,
  Offer: 0,
  Rejected: 0,
  Withdrawn: 0,
};

describe("Dashboard statistics", () => {
  describe("Empty dashboard", () => {
    it("returns zero for all statistics", () => {
      expect(
        calculateDashboardStatistics(emptyCounts),
      ).toEqual({
        totalApplications: 0,
        interviews: 0,
        awaitingResponse: 0,
        offers: 0,
        rejected: 0,
        withdrawn: 0,
        responseRate: 0,
      });
    });

    it("avoids division by zero", () => {
      const result =
        calculateDashboardStatistics(emptyCounts);

      expect(Number.isFinite(result.responseRate)).toBe(true);
      expect(result.responseRate).toBe(0);
    });
  });

  describe("Individual application statuses", () => {
    it.each([
      "Applied",
      "Under Review",
      "Interview",
      "Offer",
      "Rejected",
      "Withdrawn",
    ] as const)(
      "counts applications with the %s status",
      (status) => {
        const result = calculateDashboardStatistics({
          ...emptyCounts,
          [status]: 3,
        });

        expect(result.totalApplications).toBe(3);
      },
    );

    it("counts interview applications correctly", () => {
      const result = calculateDashboardStatistics({
        ...emptyCounts,
        Interview: 4,
      });

      expect(result.interviews).toBe(4);
    });

    it("counts offers correctly", () => {
      const result = calculateDashboardStatistics({
        ...emptyCounts,
        Offer: 3,
      });

      expect(result.offers).toBe(3);
    });

    it("counts rejected applications correctly", () => {
      const result = calculateDashboardStatistics({
        ...emptyCounts,
        Rejected: 6,
      });

      expect(result.rejected).toBe(6);
    });

    it("counts withdrawn applications correctly", () => {
      const result = calculateDashboardStatistics({
        ...emptyCounts,
        Withdrawn: 2,
      });

      expect(result.withdrawn).toBe(2);
    });
  });

  describe("Awaiting response", () => {
    it("includes applied applications", () => {
      const result = calculateDashboardStatistics({
        ...emptyCounts,
        Applied: 5,
      });

      expect(result.awaitingResponse).toBe(5);
    });

    it("includes applications under review", () => {
      const result = calculateDashboardStatistics({
        ...emptyCounts,
        "Under Review": 4,
      });

      expect(result.awaitingResponse).toBe(4);
    });

    it("combines applied and under review applications", () => {
      const result = calculateDashboardStatistics({
        ...emptyCounts,
        Applied: 5,
        "Under Review": 3,
      });

      expect(result.awaitingResponse).toBe(8);
    });

    it("excludes all other application statuses", () => {
      const result = calculateDashboardStatistics({
        ...emptyCounts,
        Interview: 3,
        Offer: 2,
        Rejected: 4,
        Withdrawn: 1,
      });

      expect(result.awaitingResponse).toBe(0);
    });
  });

  describe("Response rate", () => {
    it.each([
      "Applied",
      "Under Review",
      "Withdrawn",
    ] as const)(
      "returns zero percent for %s applications only",
      (status) => {
        const result = calculateDashboardStatistics({
          ...emptyCounts,
          [status]: 5,
        });

        expect(result.responseRate).toBe(0);
      },
    );

    it.each([
      "Interview",
      "Offer",
      "Rejected",
    ] as const)(
      "returns 100 percent for %s applications only",
      (status) => {
        const result = calculateDashboardStatistics({
          ...emptyCounts,
          [status]: 5,
        });

        expect(result.responseRate).toBe(100);
      },
    );

    it("calculates a 50 percent response rate", () => {
      const result = calculateDashboardStatistics({
        ...emptyCounts,
        Applied: 5,
        Interview: 5,
      });

      expect(result.responseRate).toBe(50);
    });

    it("rounds one third down to 33 percent", () => {
      const result = calculateDashboardStatistics({
        ...emptyCounts,
        Applied: 2,
        Interview: 1,
      });

      expect(result.responseRate).toBe(33);
    });

    it("rounds two thirds up to 67 percent", () => {
      const result = calculateDashboardStatistics({
        ...emptyCounts,
        Applied: 1,
        Interview: 2,
      });

      expect(result.responseRate).toBe(67);
    });

    it("rounds a half percentage point upwards", () => {
      const result = calculateDashboardStatistics({
        ...emptyCounts,
        Applied: 7,
        Interview: 1,
      });

      expect(result.responseRate).toBe(13);
    });

    it("includes withdrawn applications in the denominator", () => {
      const result = calculateDashboardStatistics({
        ...emptyCounts,
        Interview: 1,
        Withdrawn: 1,
      });

      expect(result.responseRate).toBe(50);
    });

    it("combines interviews, offers and rejections", () => {
      const result = calculateDashboardStatistics({
        ...emptyCounts,
        Applied: 2,
        Interview: 2,
        Offer: 1,
        Rejected: 1,
      });

      expect(result.responseRate).toBe(67);
    });
  });

  describe("Complete dashboard scenarios", () => {
    it("calculates statistics for all six statuses", () => {
      const result = calculateDashboardStatistics({
        Applied: 1,
        "Under Review": 1,
        Interview: 1,
        Offer: 1,
        Rejected: 1,
        Withdrawn: 1,
      });

      expect(result).toEqual({
        totalApplications: 6,
        interviews: 1,
        awaitingResponse: 2,
        offers: 1,
        rejected: 1,
        withdrawn: 1,
        responseRate: 50,
      });
    });

    it("calculates a realistic mixed application portfolio", () => {
      const result = calculateDashboardStatistics({
        Applied: 5,
        "Under Review": 3,
        Interview: 2,
        Offer: 1,
        Rejected: 2,
        Withdrawn: 1,
      });

      expect(result).toEqual({
        totalApplications: 14,
        interviews: 2,
        awaitingResponse: 8,
        offers: 1,
        rejected: 2,
        withdrawn: 1,
        responseRate: 36,
      });
    });

    it("handles large application counts", () => {
      const result = calculateDashboardStatistics({
        Applied: 10000,
        "Under Review": 5000,
        Interview: 2000,
        Offer: 1000,
        Rejected: 1500,
        Withdrawn: 500,
      });

      expect(result.totalApplications).toBe(20000);
      expect(result.awaitingResponse).toBe(15000);
      expect(result.responseRate).toBe(23);
    });

    it("does not mutate the original status counts", () => {
      const counts = Object.freeze({
        ...emptyCounts,
        Applied: 5,
        Interview: 2,
      });

      const original = { ...counts };

      calculateDashboardStatistics(counts);

      expect(counts).toEqual(original);
    });

    it("returns consistent results for identical inputs", () => {
      const counts = {
        ...emptyCounts,
        Applied: 4,
        Interview: 3,
        Offer: 1,
      };

      expect(
        calculateDashboardStatistics(counts),
      ).toEqual(
        calculateDashboardStatistics(counts),
      );
    });
  });
});
