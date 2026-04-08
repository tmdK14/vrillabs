import { ProjectContext } from "@vrillabs/core";
import { GapsResult, HypothesisResult, HypothesisSchema } from "@vrillabs/schemas";
import { runStructured } from "../shared/runStructured";

const systemPrompt = `You are generating scientific hypotheses from identified research gaps.

Each hypothesis must:
- Be directly derived from one of the provided gaps
- Be testable and falsifiable
- Include a clear null hypothesis
- Include concrete falsification criteria — what result would disprove it

Avoid vague or generic ideas. Be specific to the project domain.

Return ONLY valid JSON.
No explanation.
No markdown.`;

export async function hypothesisAgent(
  context: ProjectContext,
  gaps: GapsResult
): Promise<HypothesisResult> {
  const formattedGaps = gaps
    .map((g, i) => `Gap ${i + 1}: ${g.title}\n  ${g.description}`)
    .join("\n\n");

  const userPrompt = `
Project Title:
${context.title ?? "Unknown"}

Summary:
${context.summaryText}

Identified Research Gaps:
${formattedGaps || "None"}

Generate one testable hypothesis per gap.

For each hypothesis provide:
- title
- statement
- reasoning
- nullHypothesis
- falsificationCriteria
`.trim();

  return runStructured({
    system: systemPrompt,
    user: userPrompt,
    schema: HypothesisSchema,
  });
}
