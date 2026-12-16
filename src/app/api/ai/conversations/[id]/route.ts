import { NextResponse } from "next/server";
import { z } from "zod";

import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";

interface RouteContext {
  params: Promise<{ id: string }>;
}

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

export async function GET(
  _request: Request,
  context: RouteContext
) {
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

    const { id } = await context.params;

    const validated = z.string().uuid().safeParse(id);

    if (!validated.success) {
      return respond(
        {
          success: false,
          message: "Invalid conversation ID.",
        },
        400
      );
    }

    const { data: conversation, error } = await supabase
      .from("ai_conversations")
      .select("id, title, created_at, updated_at")
      .eq("id", validated.data)
      .eq("user_id", user.id)
      .maybeSingle();

    if (error) {
      return respond(
        {
          success: false,
          message: "Unable to load conversation.",
        },
        500
      );
    }

    if (!conversation) {
      return respond(
        {
          success: false,
          message: "Conversation not found.",
        },
        404
      );
    }

    const {
      data: messages,
      error: messagesError,
    } = await supabase
      .from("ai_messages")
      .select("id, role, content, created_at")
      .eq("conversation_id", validated.data)
      .eq("user_id", user.id)
      .order("created_at", { ascending: true })
      .order("id", { ascending: true })
      .limit(100);

    if (messagesError) {
      return respond(
        {
          success: false,
          message: "Unable to load messages.",
        },
        500
      );
    }

    return respond({
      success: true,
      conversation,
      messages: messages ?? [],
    });
  } catch {
    return respond(
      {
        success: false,
        message: "Unable to load conversation.",
      },
      500
    );
  }
}

const renameSchema = z.object({
  title: z.string().trim().min(1).max(150),
}).strict();

function hasAllowedOrigin(request: Request) {
  const origin = request.headers.get("origin");

  return origin === new URL(request.url).origin;
}

async function readRenameBody(
  request: Request
): Promise<unknown> {
  const reader = request.body?.getReader();

  if (!reader) {
    throw new Error("Missing request body");
  }

  const decoder = new TextDecoder();
  let body = "";
  let bytes = 0;

  try {
    while (true) {
      const { done, value } = await reader.read();

      if (done) break;

      bytes += value.byteLength;

      if (bytes > 4096) {
        await reader.cancel();
        throw new Error("Request body too large");
      }

      body += decoder.decode(value, {
        stream: true,
      });
    }

    body += decoder.decode();

    return JSON.parse(body);
  } finally {
    reader.releaseLock();
  }
}

export async function PATCH(
  request: Request,
  context: RouteContext
) {
  try {
    if (!hasAllowedOrigin(request)) {
      return respond({
        success: false,
        message: "Request origin is not allowed.",
      }, 403);
    }

    const supabase = await createClient();

    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return respond({
        success: false,
        message: "Authentication required.",
      }, 401);
    }

    const { id } = await context.params;

    const validatedId =
      z.string().uuid().safeParse(id);

    if (!validatedId.success) {
      return respond({
        success: false,
        message: "Invalid conversation ID.",
      }, 400);
    }

    const contentType = request.headers
      .get("content-type")
      ?.split(";")[0]
      .trim()
      .toLowerCase();

    if (contentType !== "application/json") {
      return respond({
        success: false,
        message: "A JSON request is required.",
      }, 415);
    }

    let body: unknown;

    try {
      body = await readRenameBody(request);
    } catch {
      return respond({
        success: false,
        message: "Invalid request body.",
      }, 400);
    }

    const validatedBody =
      renameSchema.safeParse(body);

    if (!validatedBody.success) {
      return respond({
        success: false,
        message:
          "Enter a title between 1 and 150 characters.",
      }, 400);
    }

    const admin = createAdminClient();

    const { data: conversation, error } =
      await admin
        .from("ai_conversations")
        .update({
          title: validatedBody.data.title,
        })
        .eq("id", validatedId.data)
        .eq("user_id", user.id)
        .select("id, title, created_at, updated_at")
        .maybeSingle();

    if (error) {
      return respond({
        success: false,
        message: "Unable to rename conversation.",
      }, 500);
    }

    if (!conversation) {
      return respond({
        success: false,
        message: "Conversation not found.",
      }, 404);
    }

    return respond({
      success: true,
      conversation,
    });
  } catch {
    return respond({
      success: false,
      message: "Unable to rename conversation.",
    }, 500);
  }
}

export async function DELETE(
  request: Request,
  context: RouteContext
) {
  try {
    if (!hasAllowedOrigin(request)) {
      return respond({
        success: false,
        message: "Request origin is not allowed.",
      }, 403);
    }

    const supabase = await createClient();

    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return respond({
        success: false,
        message: "Authentication required.",
      }, 401);
    }

    const { id } = await context.params;

    const validatedId =
      z.string().uuid().safeParse(id);

    if (!validatedId.success) {
      return respond({
        success: false,
        message: "Invalid conversation ID.",
      }, 400);
    }

    const admin = createAdminClient();

    const { data: conversation, error } =
      await admin
        .from("ai_conversations")
        .delete()
        .eq("id", validatedId.data)
        .eq("user_id", user.id)
        .select("id")
        .maybeSingle();

    if (error) {
      return respond({
        success: false,
        message: "Unable to delete conversation.",
      }, 500);
    }

    if (!conversation) {
      return respond({
        success: false,
        message: "Conversation not found.",
      }, 404);
    }

    return respond({
      success: true,
      conversationId: conversation.id,
    });
  } catch {
    return respond({
      success: false,
      message: "Unable to delete conversation.",
    }, 500);
  }
}
