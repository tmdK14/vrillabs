import { ProjectContext } from "@vrillabs/core";
import { AuditResult, GapsResult, GapsSchema } from "@vrillabs/schemas";
import { runStructured } from "../shared/runStructured";

const systemPrompt = `You are identifying research gaps in a scientific project.

Focus on:
- Missing investigations that the current project fails to address
- Unexplored variables or conditions
- Areas where evidence is weak or contradictory
- Directions that would meaningfully extend the work

Do NOT generate obvious or generic suggestions.
Ground every gap in the provided project context and audit findings.

Return ONLY valid JSON.
No explanation.
No markdown.`;

export async function gapFinderAgent(
  context: ProjectContext,
  audit: AuditResult
): Promise<GapsResult> {
  const userPrompt = `
Project Title:
${context.title ?? "Unknown"}

Summary:
${context.summaryText}

Audit Findings:
- Novelty Score: ${audit.novelty.score.toFixed(2)} — Weaknesses: ${audit.novelty.weaknesses.join(", ") || "None"}
- Methodology Score: ${audit.methodology.score.toFixed(2)} — Weaknesses: ${audit.methodology.weaknesses.join(", ") || "None"}
- Reproducibility Score: ${audit.reproducibility.score.toFixed(2)} — Weaknesses: ${audit.reproducibility.weaknesses.join(", ") || "None"}

Missing Core Documents:
${context.missingCoreDocs.join(", ") || "None"}

Identify 3 to 5 specific research gaps.

For each gap provide:
- title
- description
- impact
- reasonMissing
`.trim();

  return runStructured({
    system: systemPrompt,
    user: userPrompt,
    schema: GapsSchema,
  });
}
