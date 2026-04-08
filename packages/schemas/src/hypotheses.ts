import { z } from "zod";

export const HypothesisSchema = z.array(
  z.object({
    title: z.string(),
    statement: z.string(),
    reasoning: z.string(),
    nullHypothesis: z.string(),
    falsificationCriteria: z.string(),
  })
);

export type HypothesisResult = z.infer<typeof HypothesisSchema>;
