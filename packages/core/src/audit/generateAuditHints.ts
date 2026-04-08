import { ProjectContext } from "../project/types.context";
import { AuditHints } from "./types.hints";

const QUALITY_KEYWORDS: string[] = [
  "control",
  "replicate",
  "replication",
  "sample size",
  "p-value",
  "p value",
  "randomized",
  "baseline",
  "dataset",
];

const RED_FLAG_PHRASES: string[] = [
  "future work",
  "needs validation",
  "preliminary",
  "pilot study",
  "not evaluated",
];

function allContent(context: ProjectContext): string {
  return context.docs.map((d) => d.content).join("\n").toLowerCase();
}

export function generateAuditHints(context: ProjectContext): AuditHints {
  const content = allContent(context);

  const detectedKeywords = QUALITY_KEYWORDS.filter((kw) =>
    content.includes(kw.toLowerCase())
  );

  const redFlags = RED_FLAG_PHRASES.filter((phrase) =>
    content.includes(phrase.toLowerCase())
  );

  return {
    missingSections: context.missingCoreDocs,
    detectedKeywords,
    redFlags,
  };
}
