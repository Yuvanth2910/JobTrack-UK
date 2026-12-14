import { describe, expect, it } from "vitest";

import { passwordSchema } from "@/lib/validations/password";

const validPassword = {
  currentPassword: "OldPassword123!",
  newPassword: "NewPassword456!",
  confirmPassword: "NewPassword456!",
};

describe("Password validation", () => {
  describe("Valid password changes", () => {
    it("accepts a valid password change", () => {
      expect(
        passwordSchema.safeParse(validPassword).success,
      ).toBe(true);
    });

    it.each([
      "Abcd1234",
      "SecurePassword123!",
      "Password with spaces 123!",
      "Sécurisé123!",
      "安全密码测试123!",
    ])("accepts a valid new password: %s", (password) => {
      const result = passwordSchema.safeParse({
        ...validPassword,
        newPassword: password,
        confirmPassword: password,
      });

      expect(result.success).toBe(true);
    });

    it("preserves password whitespace", () => {
      const password = "  NewPassword123!  ";

      const result = passwordSchema.parse({
        ...validPassword,
        newPassword: password,
        confirmPassword: password,
      });

      expect(result.newPassword).toBe(password);
      expect(result.confirmPassword).toBe(password);
    });
  });

  describe("Required fields", () => {
    it.each([
      "currentPassword",
      "newPassword",
      "confirmPassword",
    ])("rejects an empty %s", (field) => {
      const result = passwordSchema.safeParse({
        ...validPassword,
        [field]: "",
      });

      expect(result.success).toBe(false);
    });

    it.each([
      "currentPassword",
      "newPassword",
      "confirmPassword",
    ])("rejects a missing %s", (field) => {
      const result = passwordSchema.safeParse({
        ...validPassword,
        [field]: undefined,
      });

      expect(result.success).toBe(false);
    });

    it.each([
      "currentPassword",
      "newPassword",
      "confirmPassword",
    ])("rejects a non-string %s", (field) => {
      const result = passwordSchema.safeParse({
        ...validPassword,
        [field]: 12345678,
      });

      expect(result.success).toBe(false);
    });
  });

  describe("Password length", () => {
    it.each([1, 4, 7])(
      "rejects a new password containing %i characters",
      (length) => {
        const password = "a".repeat(length);

        const result = passwordSchema.safeParse({
          ...validPassword,
          newPassword: password,
          confirmPassword: password,
        });

        expect(result.success).toBe(false);
      },
    );

    it.each([8, 16, 32, 72])(
      "accepts a new password containing %i ASCII characters",
      (length) => {
        const password = "a".repeat(length);

        const result = passwordSchema.safeParse({
          ...validPassword,
          newPassword: password,
          confirmPassword: password,
        });

        expect(result.success).toBe(true);
      },
    );

    it.each([73, 100])(
      "rejects a new password containing %i characters",
      (length) => {
        const password = "a".repeat(length);

        const result = passwordSchema.safeParse({
          ...validPassword,
          newPassword: password,
          confirmPassword: password,
        });

        expect(result.success).toBe(false);
      },
    );

    it("accepts a current password of 1024 characters", () => {
      const result = passwordSchema.safeParse({
        ...validPassword,
        currentPassword: "a".repeat(1024),
      });

      expect(result.success).toBe(true);
    });

    it("rejects a current password exceeding 1024 characters", () => {
      const result = passwordSchema.safeParse({
        ...validPassword,
        currentPassword: "a".repeat(1025),
      });

      expect(result.success).toBe(false);
    });

    it("rejects confirmation exceeding 72 characters", () => {
      const result = passwordSchema.safeParse({
        ...validPassword,
        confirmPassword: "a".repeat(73),
      });

      expect(result.success).toBe(false);
    });
  });

  describe("UTF-8 byte limits", () => {
    it.each([
      "é".repeat(36),
      "密".repeat(24),
      "🔒".repeat(18),
    ])("accepts a password of exactly 72 UTF-8 bytes: %s", (password) => {
      expect(
        new TextEncoder().encode(password).length,
      ).toBe(72);

      const result = passwordSchema.safeParse({
        ...validPassword,
        newPassword: password,
        confirmPassword: password,
      });

      expect(result.success).toBe(true);
    });

    it.each([
      "é".repeat(37),
      "密".repeat(25),
      "🔒".repeat(19),
    ])("rejects a password exceeding 72 UTF-8 bytes: %s", (password) => {
      expect(
        new TextEncoder().encode(password).length,
      ).toBeGreaterThan(72);

      const result = passwordSchema.safeParse({
        ...validPassword,
        newPassword: password,
        confirmPassword: password,
      });

      expect(result.success).toBe(false);
    });
  });

  describe("Password matching", () => {
    it("rejects mismatched new passwords", () => {
      const result = passwordSchema.safeParse({
        ...validPassword,
        confirmPassword: "DifferentPassword123!",
      });

      expect(result.success).toBe(false);
    });

    it("rejects case-sensitive mismatches", () => {
      const result = passwordSchema.safeParse({
        ...validPassword,
        confirmPassword: validPassword.newPassword.toLowerCase(),
      });

      expect(result.success).toBe(false);
    });

    it("rejects whitespace differences", () => {
      const result = passwordSchema.safeParse({
        ...validPassword,
        confirmPassword: validPassword.newPassword + " ",
      });

      expect(result.success).toBe(false);
    });

    it("rejects reusing the current password", () => {
      const result = passwordSchema.safeParse({
        currentPassword: "SamePassword123!",
        newPassword: "SamePassword123!",
        confirmPassword: "SamePassword123!",
      });

      expect(result.success).toBe(false);
    });
  });

  describe("Validation error messages", () => {
    it("returns the current password required error", () => {
      const result = passwordSchema.safeParse({
        ...validPassword,
        currentPassword: "",
      });

      expect(result.success).toBe(false);

      if (!result.success) {
        expect(result.error.issues).toContainEqual(
          expect.objectContaining({
            path: ["currentPassword"],
            message: "Current password is required.",
          }),
        );
      }
    });

    it("returns the minimum password length error", () => {
      const result = passwordSchema.safeParse({
        ...validPassword,
        newPassword: "short",
        confirmPassword: "short",
      });

      expect(result.success).toBe(false);

      if (!result.success) {
        expect(result.error.issues).toContainEqual(
          expect.objectContaining({
            path: ["newPassword"],
            message: "Password must contain at least 8 characters.",
          }),
        );
      }
    });

    it("returns the password mismatch error", () => {
      const result = passwordSchema.safeParse({
        ...validPassword,
        confirmPassword: "DifferentPassword123!",
      });

      expect(result.success).toBe(false);

      if (!result.success) {
        expect(result.error.issues).toContainEqual(
          expect.objectContaining({
            path: ["confirmPassword"],
            message: "New passwords do not match.",
          }),
        );
      }
    });

    it("returns the password reuse error", () => {
      const result = passwordSchema.safeParse({
        currentPassword: "SamePassword123!",
        newPassword: "SamePassword123!",
        confirmPassword: "SamePassword123!",
      });

      expect(result.success).toBe(false);

      if (!result.success) {
        expect(result.error.issues).toContainEqual(
          expect.objectContaining({
            path: ["newPassword"],
            message: "New password must be different from your current password.",
          }),
        );
      }
    });

    it("returns the UTF-8 byte limit error", () => {
      const password = "é".repeat(37);

      const result = passwordSchema.safeParse({
        ...validPassword,
        newPassword: password,
        confirmPassword: password,
      });

      expect(result.success).toBe(false);

      if (!result.success) {
        expect(result.error.issues).toContainEqual(
          expect.objectContaining({
            path: ["newPassword"],
            message: "Password cannot exceed 72 UTF-8 bytes.",
          }),
        );
      }
    });
  });

  describe("Unexpected fields", () => {
    it("strips fields outside the password schema", () => {
      const result = passwordSchema.parse({
        ...validPassword,
        userId: "another-user",
        role: "admin",
        email: "test@example.com",
      });

      expect(result).toEqual(validPassword);
    });
  });
});
