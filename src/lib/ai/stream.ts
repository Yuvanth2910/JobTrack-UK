import "server-only";

import { streamText } from "ai";

import { AI_LIMITS, getAIConfig } from "./config";
import { saveAIExchange } from "./conversations";
import type { AIStorageContext } from "./request-handler";
import { getAIModel } from "./provider";
import {
  getSystemPrompt,
  buildContextualUserPrompt,
} from "./prompts";
import { handleAIError } from "./errors";

import type { AIGenerationInput } from "./types";

export function createAIStreamResponse(
  input: AIGenerationInput,
  remaining: number,
  requestSignal: AbortSignal,
  storage?: AIStorageContext
): Response {
  const controller = new AbortController();

  const signal = AbortSignal.any([
    requestSignal,
    controller.signal,
    AbortSignal.timeout(AI_LIMITS.timeoutMs),
  ]);

  const encoder = new TextEncoder();

  const stream = new ReadableStream<Uint8Array>({
    async start(output) {
      function send(event: Record<string, unknown>) {
        output.enqueue(
          encoder.encode(JSON.stringify(event) + "\n")
        );
      }

      try {
        send({
          type: "metadata",
          remaining,
        });

        const result = streamText({
          model: getAIModel(),
          system: input.applicationContext
            ? getSystemPrompt(input.feature, true)
            : getSystemPrompt(input.feature),
          messages: [
            ...(input.history ?? []),
            {
              role: "user" as const,
              content: buildContextualUserPrompt(
                input.prompt,
                input.applicationContext
              ),
            },
          ],
          maxOutputTokens: AI_LIMITS.maxOutputTokens,
          maxRetries: AI_LIMITS.maxRetries,
          abortSignal: signal,
        });

        let fullText = "";
        let finished = false;
        let hasText = false;
        let failed = false;

        for await (const part of result.fullStream) {
          if (signal.aborted) {
            throw signal.reason;
          }

          if (part.type === "finish") {
            finished = part.finishReason === "stop";
          }

          if (part.type === "text-delta") {
            fullText += part.text;

            if (fullText.length > 24000) {
              throw new Error("AI_RESPONSE_TOO_LARGE");
            }

            if (part.text.trim()) {
              hasText = true;
            }

            send({
              type: "delta",
              text: part.text,
            });
          }

          if (part.type === "error") {
            const error = handleAIError(part.error);

            send({
              type: "error",
              code: error.code,
              message: error.message,
            });

            failed = true;
            break;
          }

          if (part.type === "abort") {
            throw new Error("AI_STREAM_ABORTED");
          }
        }

        if (!failed) {
          if (signal.aborted) {
            throw signal.reason;
          }

          if (!hasText) {
            send({
              type: "error",
              code: "EMPTY_RESPONSE",
              message: "The AI returned an empty response.",
            });
          } else {
            if (storage) {
              if (!finished) {
                send({
                  type: "storage-warning",
                  message:
                    "The response was incomplete and was not saved.",
                });
              } else {
                const saved = await saveAIExchange({
                  userId: storage.userId,
                  conversationId: storage.conversationId,
                  prompt: input.prompt,
                  response: fullText,
                  model: getAIConfig().model,
                });

                if (saved.success) {
                  send({
                    type: "saved",
                    conversationId: saved.conversationId,
                  });
                } else {
                  send({
                    type: "storage-warning",
                    message: saved.message,
                  });
                }
              }
            }

            send({
              type: "done",
            });
          }
        }
      } catch (error) {
        if (!requestSignal.aborted && !controller.signal.aborted) {
          const failure = handleAIError(error);

          try {
            send({
              type: "error",
              code: failure.code,
              message: failure.message,
            });
          } catch {
            // The client has disconnected.
          }
        }
      } finally {
        controller.abort();

        try {
          output.close();
        } catch {
          // The stream has already been cancelled.
        }
      }
    },

    cancel() {
      controller.abort();
    },
  });

  return new Response(stream, {
    status: 200,
    headers: {
      "Content-Type": "application/x-ndjson; charset=utf-8",
      "Cache-Control": "private, no-store, no-transform",
      "X-Content-Type-Options": "nosniff",
      "X-Accel-Buffering": "no",
    },
  });
}
