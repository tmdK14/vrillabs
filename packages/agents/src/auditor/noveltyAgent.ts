import { ProjectContext, AuditHints } from "@vrillabs/core";
import { AuditSection, AuditSectionSchema } from "@vrillabs/schemas";
import { runStructured } from "../shared/runStructured";

const systemPrompt = `You are evaluating ONLY the novelty of a research project.

Ignore methodology and reproducibility entirely.

Focus exclusively on:
- Originality of the core idea
- Distinctiveness of contribution vs. existing work
- Risk of redundancy or incremental-only value

Be critical. Penalize vague or unsubstantiated claims of novelty.

Return ONLY valid JSON.
No explanation.
No markdown.`;

export async function noveltyAgent(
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

Evaluate ONLY the novelty of this project.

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
