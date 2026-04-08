import { z } from "zod";

export const ExperimentSchema = z.array(
  z.object({
    title: z.string(),
    goal: z.string(),
    materials: z.array(z.string()),
    procedure: z.array(z.string()),
    controls: z.array(z.string()),
    metrics: z.array(z.string()),
    expectedResults: z.string(),
    risks: z.array(z.string()),
  })
);

export type ExperimentResult = z.infer<typeof ExperimentSchema>;
