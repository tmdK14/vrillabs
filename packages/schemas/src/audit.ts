import { z } from "zod";

export const AuditSectionSchema = z.object({
  score: z.number().min(0).max(1),
  strengths: z.array(z.string()),
  weaknesses: z.array(z.string()),
  missingItems: z.array(z.string()),
  rationale: z.string(),
});

export type AuditSection = z.infer<typeof AuditSectionSchema>;

export const VerdictSchema = z.object({
  overall: z.object({
    score: z.number().min(0).max(1),
    verdict: z.enum(["valid", "invalid", "high-risk"]),
    summary: z.string(),
  }),
  recommendations: z.array(z.string()),
});

export type VerdictResult = z.infer<typeof VerdictSchema>;

export const AuditSchema = z.object({
  novelty: AuditSectionSchema,
  methodology: AuditSectionSchema,
  reproducibility: AuditSectionSchema,
  overall: z.object({
    score: z.number().min(0).max(1),
    verdict: z.enum(["valid", "invalid", "high-risk"]),
    summary: z.string(),
  }),
  recommendations: z.array(z.string()),
});

export type AuditResult = z.infer<typeof AuditSchema>;
