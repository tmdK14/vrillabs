import { z } from "zod";

export const GapsSchema = z.array(
  z.object({
    title: z.string(),
    description: z.string(),
    impact: z.string(),
    reasonMissing: z.string(),
  })
);

export type GapsResult = z.infer<typeof GapsSchema>;
