import "server-only";

import { createGoogleGenerativeAI } from "@ai-sdk/google";
import { getAIConfig } from "./config";

export function getAIModel() {
  const config = getAIConfig();

  const provider = createGoogleGenerativeAI({
    apiKey: config.apiKey,
  });

  return provider(config.model);
}
