import { z } from "zod";

export const writingProviderSchema = z.object({
  subject: z.string().nullable(),

  content: z.string(),

  suggestions: z.array(z.string()),

  missingInformation: z.array(z.string()),
});
