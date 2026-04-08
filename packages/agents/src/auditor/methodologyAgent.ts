import { ProjectContext, AuditHints } from "@vrillabs/core";
import { AuditSection, AuditSectionSchema } from "@vrillabs/schemas";
import { runStructured } from "../shared/runStructured";

const systemPrompt = `You are evaluating ONLY the methodology of a research project.

Ignore novelty and reproducibility entirely.

Focus exclusively on:
- Soundness of experimental design
- Clarity of variables, controls, and procedures
- Adequacy of sample size and statistical approach
- Internal consistency of the described methods

Be critical. Penalize absent controls, undefined variables, or weak experimental design.

Return ONLY valid JSON.
No explanation.
No markdown.`;

export async function methodologyAgent(
  context: ProjectContext,
  hints: AuditHints
): Promise<AuditSection> {
  const userPrompt = `
Project Title:
${context.title ?? "Unknown"}

Summary:
${context.summaryText}

Detected Claims:
${context.detectedClaims.join("\n") || "None"}

Heuristic Signals:
- Missing Sections: ${hints.missingSections.join(", ") || "None"}
- Detected Keywords: ${hints.detectedKeywords.join(", ") || "None"}
- Red Flags: ${hints.redFlags.join(", ") || "None"}

Use these signals to guide your evaluation. Do not ignore them.

Evaluate ONLY the methodology of this project.

Provide:
- score (0 to 1)
- strengths
- weaknesses
- missingItems
- rationale
`.trim();

  return runStructured({
    system: systemPrompt,
    user: userPrompt,
    schema: AuditSectionSchema,
  });
}
