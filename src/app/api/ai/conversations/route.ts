import { NextResponse } from "next/server";

import { createClient } from "@/lib/supabase/server";

function respond(
  data: Record<string, unknown>,
  status = 200
) {
  return NextResponse.json(data, {
    status,
    headers: {
      "Cache-Control": "private, no-store",
    },
  });
}

export async function GET() {
  try {
    const supabase = await createClient();

    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return respond(
        {
          success: false,
          message: "Authentication required.",
        },
        401
      );
    }

    const { data, error } = await supabase
      .from("ai_conversations")
      .select("id, title, created_at, updated_at")
      .eq("user_id", user.id)
      .order("updated_at", { ascending: false })
      .order("id", { ascending: false })
      .limit(50);

    if (error) {
      return respond(
        {
          success: false,
          message: "Unable to load conversations.",
        },
        500
      );
    }

    return respond({
      success: true,
      conversations: data ?? [],
    });
  } catch {
    return respond(
      {
        success: false,
        message: "Unable to load conversations.",
      },
      500
    );
  }
}
