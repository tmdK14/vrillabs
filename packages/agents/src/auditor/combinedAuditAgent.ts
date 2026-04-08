import { ProjectContext, generateAuditHints } from "@vrillabs/core";
import { AuditResult, AuditSchema } from "@vrillabs/schemas";
import { runStructured } from "../shared/runStructured";

const systemPrompt = `You are a rigorous scientific reviewer.

Your job is to critically evaluate a research project.

You must:
- Be skeptical and precise
- Avoid speculation
- Only use provided information
- Explicitly mention uncertainty when evidence is weak
- Penalize missing methodology or vague claims
- Incorporate heuristic signals into your reasoning
- Prioritize concrete evidence over speculation

Return ONLY valid JSON.
No explanation.
No markdown.`;

export async function combinedAuditAgent(
  context: ProjectContext
): Promise<AuditResult> {
  const hints = generateAuditHints(context);

  const userPrompt = `
Project Title:
${context.title ?? "Unknown"}

Summary:
${context.summaryText}

Detected Claims:
${context.detectedClaims.join("\n") || "None"}

Missing Core Documents:
${context.missingCoreDocs.join(", ") || "None"}

Heuristic Signals:
- Missing Sections: ${hints.missingSections.join(", ") || "None"}
- Detected Keywords: ${hints.detectedKeywords.join(", ") || "None"}
- Red Flags: ${hints.redFlags.join(", ") || "None"}

Use these signals to guide your evaluation. Do not ignore them.

Evaluate the project across:

1. Novelty
2. Methodology
3. Reproducibility

Each scored from 0 to 1.

Also provide for each dimension:
- strengths
- weaknesses
- missingItems
- rationale

Then provide an overall score, verdict (must be one of: "valid", "invalid", "high-risk"), and summary.

Finally include actionable recommendations.
`.trim();

  return runStructured({
    system: systemPrompt,
    user: userPrompt,
    schema: AuditSchema,
  });
}
