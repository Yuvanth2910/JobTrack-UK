import { describe, expect, it, vi } from "vitest";

import { readAIStream } from "@/lib/ai/read-stream";

const encoder = new TextEncoder();

function createResponse(
  chunks: Array<string | Uint8Array>,
  contentType = "application/x-ndjson"
) {
  return new Response(
    new ReadableStream<Uint8Array>({
      start(controller) {
        for (const chunk of chunks) {
          controller.enqueue(
            typeof chunk === "string"
              ? encoder.encode(chunk)
              : chunk
          );
        }

        controller.close();
      },
    }),
    {
      headers: {
        "Content-Type": contentType,
      },
    }
  );
}

function event(data: Record<string, unknown>) {
  return JSON.stringify(data) + "\n";
}

function callbacks() {
  return {
    onDelta: vi.fn(),
    onRemaining: vi.fn(),
  };
}

describe("AI streaming success", () => {
  it("combines multiple text chunks", async () => {
    const handlers = callbacks();

    const response = createResponse([
      event({ type: "delta", text: "Hello" }),
      event({ type: "delta", text: " world" }),
      event({ type: "done" }),
    ]);

    expect(
      await readAIStream(response, handlers)
    ).toBe("Hello world");

    expect(handlers.onDelta).toHaveBeenNthCalledWith(
      1,
      "Hello"
    );

    expect(handlers.onDelta).toHaveBeenNthCalledWith(
      2,
      "Hello world"
    );
  });

  it("updates the remaining request count", async () => {
    const handlers = callbacks();

    await readAIStream(
      createResponse([
        event({ type: "metadata", remaining: 17 }),
        event({ type: "delta", text: "Hello" }),
        event({ type: "done" }),
      ]),
      handlers
    );

    expect(handlers.onRemaining).toHaveBeenCalledWith(17);
  });

  it("handles JSON split across network chunks", async () => {
    const response = createResponse([
      '{"type":"del',
      'ta","text":"Hello"}\n',
      '{"type":"done"}\n',
    ]);

    expect(
      await readAIStream(response, callbacks())
    ).toBe("Hello");
  });

  it("preserves Unicode split across byte boundaries", async () => {
    const bytes = encoder.encode(
      event({ type: "delta", text: "Hello 🌍" }) +
      event({ type: "done" })
    );

    const chunks = Array.from(
      bytes,
      (byte) => Uint8Array.of(byte)
    );

    expect(
      await readAIStream(
        createResponse(chunks),
        callbacks()
      )
    ).toBe("Hello 🌍");
  });

  it("preserves Markdown and code formatting", async () => {
    const markdown =
      "# React\n\n**Example**\n\n```js\nconst x = 1;\n```";

    expect(
      await readAIStream(
        createResponse([
          event({ type: "delta", text: markdown }),
          event({ type: "done" }),
        ]),
        callbacks()
      )
    ).toBe(markdown);
  });
});

describe("AI streaming validation", () => {
  it("rejects unexpected content types", async () => {
    await expect(
      readAIStream(
        createResponse(["Hello"], "text/html"),
        callbacks()
      )
    ).rejects.toThrow("Unexpected AI response format.");
  });

  it("rejects malformed JSON", async () => {
    await expect(
      readAIStream(
        createResponse(["invalid-json\n"]),
        callbacks()
      )
    ).rejects.toThrow();
  });

  it("rejects unsupported event types", async () => {
    await expect(
      readAIStream(
        createResponse([
          event({ type: "unknown" }),
        ]),
        callbacks()
      )
    ).rejects.toThrow("Invalid AI streaming response.");
  });

  it("rejects invalid quota metadata", async () => {
    await expect(
      readAIStream(
        createResponse([
          event({ type: "metadata", remaining: 999 }),
        ]),
        callbacks()
      )
    ).rejects.toThrow("Invalid AI streaming response.");
  });

  it("rejects events after completion", async () => {
    await expect(
      readAIStream(
        createResponse([
          event({ type: "delta", text: "Hello" }),
          event({ type: "done" }),
          event({ type: "delta", text: "Unexpected" }),
        ]),
        callbacks()
      )
    ).rejects.toThrow("Invalid AI streaming response.");
  });
});

describe("AI streaming error handling", () => {
  it("handles HTTP quota errors", async () => {
    const handlers = callbacks();

    const response = Response.json(
      {
        success: false,
        message: "Daily AI usage limit reached.",
        remaining: 0,
      },
      { status: 429 }
    );

    await expect(
      readAIStream(response, handlers)
    ).rejects.toThrow("Daily AI usage limit reached.");

    expect(handlers.onRemaining).toHaveBeenCalledWith(0);
  });

  it("handles provider error events", async () => {
    await expect(
      readAIStream(
        createResponse([
          event({
            type: "error",
            code: "PROVIDER_UNAVAILABLE",
            message: "AI service unavailable.",
          }),
        ]),
        callbacks()
      )
    ).rejects.toThrow("AI service unavailable.");
  });

  it("rejects interrupted responses", async () => {
    await expect(
      readAIStream(
        createResponse([
          event({ type: "delta", text: "Partial text" }),
        ]),
        callbacks()
      )
    ).rejects.toThrow("The AI response was interrupted.");
  });

  it("rejects empty completed responses", async () => {
    await expect(
      readAIStream(
        createResponse([
          event({ type: "delta", text: "   " }),
          event({ type: "done" }),
        ]),
        callbacks()
      )
    ).rejects.toThrow("The AI returned an empty response.");
  });

  it("rejects oversized generated responses", async () => {
    await expect(
      readAIStream(
        createResponse([
          event({
            type: "delta",
            text: "a".repeat(24001),
          }),
          event({ type: "done" }),
        ]),
        callbacks()
      )
    ).rejects.toThrow("AI response exceeded its size limit.");
  });
});
