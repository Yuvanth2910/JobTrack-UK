import { z } from "zod";

export const passwordSchema = z
  .object({
    currentPassword: z
      .string()
      .min(1, "Current password is required.")
      .max(1024, "Password is too long."),

    newPassword: z
      .string()
      .min(8, "Password must contain at least 8 characters.")
      .max(72, "Password cannot exceed 72 characters.")
      .refine((value) => new TextEncoder().encode(value).length <= 72, {
        message: "Password cannot exceed 72 UTF-8 bytes.",
      }),

    confirmPassword: z
      .string()
      .min(1, "Please confirm your new password.")
      .max(72, "Password cannot exceed 72 characters."),
  })
  .refine((data) => data.newPassword === data.confirmPassword, {
    message: "New passwords do not match.",
    path: ["confirmPassword"],
  })
  .refine((data) => data.currentPassword !== data.newPassword, {
    message: "New password must be different from your current password.",
    path: ["newPassword"],
  });

export type PasswordInput = z.infer<typeof passwordSchema>;
