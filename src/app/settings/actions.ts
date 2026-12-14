"use server";

import { revalidatePath } from "next/cache";

import { requireAuth } from "@/lib/auth";
import { profileSchema } from "@/lib/validations/profile";
import { passwordSchema } from "@/lib/validations/password";

type ProfileActionResult = {
  success: boolean;
  message: string;
  fullName?: string;
  fieldErrors?: Record<string, string[]>;
};

type PasswordActionResult = {
  success: boolean;
  message: string;
  fieldErrors?: Record<string, string[]>;
};

/**
 * Update the authenticated user's profile.
 */
export async function updateProfile(
  formData: FormData,
): Promise<ProfileActionResult> {
  const { supabase } = await requireAuth();

  const validation = profileSchema.safeParse({
    fullName: formData.get("fullName"),
  });

  if (!validation.success) {
    const fieldErrors: Record<string, string[]> = {};

    for (const issue of validation.error.issues) {
      const field = String(issue.path[0] ?? "form");

      if (!fieldErrors[field]) {
        fieldErrors[field] = [];
      }

      fieldErrors[field].push(issue.message);
    }

    return {
      success: false,
      message: "Please correct the highlighted fields.",
      fieldErrors,
    };
  }

  const { fullName } = validation.data;

  const { error } = await supabase.auth.updateUser({
    data: {
      full_name: fullName,
    },
  });

  if (error) {
    console.error("Profile update failed:", {
      code: error.code,
    });

    return {
      success: false,
      message: "Unable to update your profile. Please try again.",
    };
  }

  const { error: refreshError } = await supabase.auth.refreshSession();

  if (refreshError) {
    return {
      success: true,
      fullName,
      message:
        "Profile saved. Please sign in again if your displayed name has not updated.",
    };
  }

  revalidatePath("/", "layout");

  return {
    success: true,
    fullName,
    message: "Profile updated successfully!",
  };
}

/**
 * Securely update the authenticated user's password.
 *
 * Requires current-password verification to be
 * enabled in the Supabase Auth configuration.
 */
export async function updatePassword(
  formData: FormData,
): Promise<PasswordActionResult> {
  const { supabase } = await requireAuth();

  const validation = passwordSchema.safeParse({
    currentPassword: formData.get("currentPassword"),
    newPassword: formData.get("newPassword"),
    confirmPassword: formData.get("confirmPassword"),
  });

  if (!validation.success) {
    const fieldErrors: Record<string, string[]> = {};

    for (const issue of validation.error.issues) {
      const field = String(issue.path[0] ?? "form");

      if (!fieldErrors[field]) {
        fieldErrors[field] = [];
      }

      fieldErrors[field].push(issue.message);
    }

    return {
      success: false,
      message: "Please correct the highlighted fields.",
      fieldErrors,
    };
  }

  const { currentPassword, newPassword } = validation.data;

  const { error } = await supabase.auth.updateUser({
    current_password: currentPassword,
    password: newPassword,
  });

  if (error) {
    console.error("Password update failed:", {
      code: error.code,
    });

    if (error.status === 429) {
      return {
        success: false,
        message: "Too many attempts. Please wait before trying again.",
      };
    }

    if (error.code === "weak_password") {
      return {
        success: false,
        message: "Please choose a stronger password.",
        fieldErrors: {
          newPassword: [
            "Your password does not meet the security requirements.",
          ],
        },
      };
    }

    if (error.code === "reauthentication_needed") {
      return {
        success: false,
        message:
          "Please sign out and sign in again before changing your password.",
      };
    }

    return {
      success: false,
      message:
        "Unable to update your password. Check your current password and try again.",
    };
  }

  return {
    success: true,
    message: "Password updated successfully!",
  };
}
