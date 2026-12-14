import { z } from "zod";

export const profileSchema = z.object({
  fullName: z
    .string()
    .trim()
    .min(2, "Full name must contain at least 2 characters.")
    .max(100, "Full name cannot exceed 100 characters.")
    .refine((value) => !/[\u0000-\u001F\u007F]/.test(value), {
      message: "Full name contains invalid characters.",
    }),
});

export type ProfileInput = z.infer<typeof profileSchema>;
