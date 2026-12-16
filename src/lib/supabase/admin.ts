import "server-only";

import { createClient } from "@supabase/supabase-js";

export function createAdminClient() {
  const url =
    process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();

  const secret =
    process.env.SUPABASE_SECRET_KEY?.trim();

  if (
    !url ||
    !secret ||
    !secret.startsWith("sb_secret_")
  ) {
    throw new Error(
      "SUPABASE_ADMIN_CONFIGURATION_ERROR"
    );
  }

  return createClient(url, secret, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
      detectSessionInUrl: false,
    },
  });
}
