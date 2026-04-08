import { ProjectContext, AuditHints } from "@vrillabs/core";
import { AuditSection, AuditSectionSchema } from "@vrillabs/schemas";
import { runStructured } from "../shared/runStructured";

const systemPrompt = `You are evaluating ONLY the reproducibility of a research project.

Ignore novelty and methodology entirely.

Focus exclusively on:
- Completeness of documented steps and protocols
- Availability of data, materials, and parameters
- Ability for an independent researcher to replicate the work
- Presence or absence of a formal protocol document

Be critical. If a protocol document is missing, reproducibility must be scored low.

Return ONLY valid JSON.
No explanation.
No markdown.`;

export async function reproducibilityAgent(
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

Evaluate ONLY the reproducibility of this project.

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
