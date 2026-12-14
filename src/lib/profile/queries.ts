import "server-only";

import { cache } from "react";

import { requireAuth } from "@/lib/auth";

import type { UserProfile } from "@/lib/types/profile";

/**
 * Generate avatar initials from a user's name.
 */
function getInitials(fullName: string, email: string): string {
  const names = fullName.trim().split(/\s+/).filter(Boolean);

  if (names.length >= 2) {
    return `${names[0][0]}${names[names.length - 1][0]}`.toUpperCase();
  }

  if (names.length === 1) {
    return names[0].slice(0, 2).toUpperCase();
  }

  return email.slice(0, 2).toUpperCase() || "U";
}

/**
 * Retrieve the currently authenticated user's profile.
 *
 * React cache prevents duplicate profile retrieval
 * during the same server render.
 */
export const getUserProfile = cache(
  async function getUserProfile(): Promise<UserProfile> {
    const { userId, claims } = await requireAuth();

    const metadataName = claims.user_metadata?.full_name;

    const fullName =
      typeof metadataName === "string" ? metadataName.trim() : "";

    const email = typeof claims.email === "string" ? claims.email : "";

    const firstName = fullName.split(/\s+/)[0] ?? "";

    return {
      id: userId,
      fullName,
      firstName,
      email,
      initials: getInitials(fullName, email),
    };
  },
);
