import { describe, expect, it } from "vitest";

import { profileSchema } from "@/lib/validations/profile";

describe("Profile validation", () => {
  describe("Valid names", () => {
    it.each([
      "John Smith",
      "John",
      "Li",
      "Anne-Marie Smith",
      "James O'Connor",
      "José García",
      "王小明",
      "محمد علي",
    ])("accepts the valid name %s", (fullName) => {
      const result = profileSchema.safeParse({ fullName });

      expect(result.success).toBe(true);
    });

    it("trims leading and trailing whitespace", () => {
      const result = profileSchema.parse({
        fullName: "  John Smith  ",
      });

      expect(result.fullName).toBe("John Smith");
    });

    it("preserves internal spaces", () => {
      const result = profileSchema.parse({
        fullName: "John Michael Smith",
      });

      expect(result.fullName).toBe("John Michael Smith");
    });
  });

  describe("Required field validation", () => {
    it.each(["", " ", "   ", "A"])(
      "rejects an empty or excessively short name: %j",
      (fullName) => {
        const result = profileSchema.safeParse({ fullName });

        expect(result.success).toBe(false);
      },
    );

    it("rejects a missing full name", () => {
      const result = profileSchema.safeParse({});

      expect(result.success).toBe(false);
    });

    it.each([null, undefined, 123, true, [], {}])(
      "rejects an invalid name data type: %j",
      (fullName) => {
        const result = profileSchema.safeParse({ fullName });

        expect(result.success).toBe(false);
      },
    );
  });

  describe("Character limits", () => {
    it("accepts exactly two characters", () => {
      const result = profileSchema.safeParse({
        fullName: "AB",
      });

      expect(result.success).toBe(true);
    });

    it("accepts exactly 100 characters", () => {
      const result = profileSchema.safeParse({
        fullName: "A".repeat(100),
      });

      expect(result.success).toBe(true);
    });

    it("rejects names exceeding 100 characters", () => {
      const result = profileSchema.safeParse({
        fullName: "A".repeat(101),
      });

      expect(result.success).toBe(false);
    });

    it("validates the length after trimming whitespace", () => {
      const result = profileSchema.parse({
        fullName: "  " + "A".repeat(100) + "  ",
      });

      expect(result.fullName).toHaveLength(100);
    });
  });

  describe("Control character validation", () => {
    it.each([
      "John\u0000Smith",
      "John\u0001Smith",
      "John\nSmith",
      "John\rSmith",
      "John\tSmith",
      "John\u001FSmith",
      "John\u007FSmith",
    ])("rejects embedded control characters: %j", (fullName) => {
      const result = profileSchema.safeParse({ fullName });

      expect(result.success).toBe(false);
    });
  });

  describe("Validation error messages", () => {
    it("returns the correct minimum length error", () => {
      const result = profileSchema.safeParse({
        fullName: "A",
      });

      expect(result.success).toBe(false);

      if (!result.success) {
        expect(result.error.issues[0].message).toBe(
          "Full name must contain at least 2 characters.",
        );
      }
    });

    it("returns the correct maximum length error", () => {
      const result = profileSchema.safeParse({
        fullName: "A".repeat(101),
      });

      expect(result.success).toBe(false);

      if (!result.success) {
        expect(result.error.issues[0].message).toBe(
          "Full name cannot exceed 100 characters.",
        );
      }
    });

    it("returns the correct invalid character error", () => {
      const result = profileSchema.safeParse({
        fullName: "John\u0000Smith",
      });

      expect(result.success).toBe(false);

      if (!result.success) {
        expect(result.error.issues[0].message).toBe(
          "Full name contains invalid characters.",
        );
      }
    });
  });

  describe("Unexpected fields", () => {
    it("strips fields outside the profile schema", () => {
      const result = profileSchema.parse({
        fullName: "John Smith",
        email: "test@example.com",
        role: "admin",
        userId: "another-user",
      });

      expect(result).toEqual({
        fullName: "John Smith",
      });
    });
  });
});
