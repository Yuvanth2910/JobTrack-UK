import { generateAIResponse } from "@/lib/ai/generate";

import {
  handleAIRequest,
  respond,
} from "@/lib/ai/request-handler";

export async function POST(request: Request) {
  return handleAIRequest(
    request,
    async (input, remaining) => {
      const result = await generateAIResponse(input);

      if (!result.success) {
        const status =
          result.code === "RATE_LIMIT"
            ? 429
            : result.code === "TIMEOUT"
              ? 504
              : result.code === "PROVIDER_UNAVAILABLE" ||
                  result.code === "CONFIGURATION_ERROR"
                ? 503
                : 502;

        return respond({
          ...result,
          remaining,
        }, status);
      }

      return respond({
        ...result,
        remaining,
      });
    }
  );
}
