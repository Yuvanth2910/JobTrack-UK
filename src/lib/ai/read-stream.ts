import { z } from "zod";

const streamEventSchema = z.discriminatedUnion("type", [
  z.object({
    type: z.literal("metadata"),
    remaining: z.number().int().min(0).max(19),
  }),

  z.object({
    type: z.literal("delta"),
    text: z.string(),
  }),

  z.object({
    type: z.literal("saved"),
    conversationId: z.string().uuid(),
  }),

  z.object({
    type: z.literal("storage-warning"),
    message: z.string(),
  }),

  z.object({
    type: z.literal("done"),
  }),

  z.object({
    type: z.literal("error"),
    code: z.string(),
    message: z.string(),
  }),
]);

interface StreamCallbacks {
  onDelta: (text: string) => void;
  onRemaining: (remaining: number) => void;
  onSaved?: (conversationId: string) => void;
  onStorageWarning?: (message: string) => void;
}

export async function readAIStream(
  response: Response,
  callbacks: StreamCallbacks
): Promise<string> {
  if (!response.ok) {
    const data = await response.json().catch(() => null);

    if (
      typeof data?.remaining === "number" &&
      Number.isInteger(data.remaining) &&
      data.remaining >= 0 &&
      data.remaining <= 19
    ) {
      callbacks.onRemaining(data.remaining);
    }

    throw new Error(
      typeof data?.message === "string"
        ? data.message
        : "Unable to generate a response."
    );
  }

  if (
    !response.headers
      .get("content-type")
      ?.includes("application/x-ndjson")
  ) {
    throw new Error("Unexpected AI response format.");
  }

  const reader = response.body?.getReader();

  if (!reader) {
    throw new Error("AI response stream is unavailable.");
  }

  const decoder = new TextDecoder();

  let buffer = "";
  let fullText = "";
  let completed = false;

  function processLine(line: string) {
    if (!line.trim()) return;

    const parsed = streamEventSchema.safeParse(
      JSON.parse(line)
    );

    if (!parsed.success || completed) {
      throw new Error("Invalid AI streaming response.");
    }

    const event = parsed.data;

    switch (event.type) {
      case "metadata":
        callbacks.onRemaining(event.remaining);
        break;

      case "delta":
        fullText += event.text;

        if (fullText.length > 24000) {
          throw new Error("AI response exceeded its size limit.");
        }

        callbacks.onDelta(fullText);
        break;

      case "saved":
        callbacks.onSaved?.(event.conversationId);
        break;

      case "storage-warning":
        callbacks.onStorageWarning?.(event.message);
        break;

      case "done":
        completed = true;
        break;

      case "error":
        throw new Error(event.message);
    }
  }

  try {
    while (true) {
      const { done, value } = await reader.read();

      if (done) break;

      buffer += decoder.decode(value, {
        stream: true,
      });

      const lines = buffer.split("\n");
      buffer = lines.pop() ?? "";

      for (const line of lines) {
        processLine(line);
      }

      if (buffer.length > 100000) {
        throw new Error("Invalid AI stream size.");
      }
    }

    buffer += decoder.decode();

    if (buffer.trim()) {
      processLine(buffer);
    }

    if (!completed) {
      throw new Error("The AI response was interrupted.");
    }

    if (!fullText.trim()) {
      throw new Error("The AI returned an empty response.");
    }

    return fullText.trim();
  } finally {
    await reader.cancel().catch(() => undefined);
    reader.releaseLock();
  }
}
