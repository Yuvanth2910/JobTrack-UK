import "server-only";

import { cache } from "react";
import { redirect } from "next/navigation";

import { createClient } from "@/lib/supabase/server";

/**
 * Authenticate the current user.
 *
 * React cache deduplicates authentication calls
 * within the same server render.
 */
export const requireAuth = cache(async function requireAuth() {
  const supabase = await createClient();

  const { data, error } = await supabase.auth.getClaims();

  const userId = data?.claims?.sub;

  if (error || !userId) {
    redirect("/login");
  }

  return {
    supabase,
    userId,
    claims: data.claims,
  };
});
