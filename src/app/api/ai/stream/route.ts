import { handleAIRequest } from "@/lib/ai/request-handler";
import { createAIStreamResponse } from "@/lib/ai/stream";

export async function POST(request: Request) {
  return handleAIRequest(
    request,
    (input, remaining, signal, storage) =>
      storage
        ? createAIStreamResponse(
            input,
            remaining,
            signal,
            storage
          )
        : createAIStreamResponse(
            input,
            remaining,
            signal
          ),
    {
      allowStorage: true,
      allowApplicationContext: true,
    }
  );
}
