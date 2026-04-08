import { ProjectContext } from "@vrillabs/core";
import { HypothesisResult, ExperimentResult, ExperimentSchema } from "@vrillabs/schemas";
import { runStructured } from "../shared/runStructured";

const systemPrompt = `You are designing scientific experiments to test research hypotheses.

Each experiment must:
- Directly test the stated hypothesis
- Be practically executable
- Include specific materials and step-by-step procedures
- Define controls, measurable metrics, and expected results
- Acknowledge realistic risks

Be concise. Limit each list to 3-5 items maximum.
Design at most 3 experiments total.

Return ONLY valid JSON.
No explanation.
No markdown.`;

export async function experimentAgent(
  context: ProjectContext,
  hypotheses: HypothesisResult
): Promise<ExperimentResult> {
  const formattedHypotheses = hypotheses
    .map(
      (h, i) =>
        `Hypothesis ${i + 1}: ${h.title}\n  Statement: ${h.statement}\n  Falsification: ${h.falsificationCriteria}`
    )
    .join("\n\n");

  const userPrompt = `
Project Title:
${context.title ?? "Unknown"}

Summary:
${context.summaryText}

Hypotheses to Test:
${formattedHypotheses || "None"}

Design experiments for the 3 most important hypotheses only.

For each experiment provide:
- title
- goal
- materials (list)
- procedure (ordered steps)
- controls (list)
- metrics (list)
- expectedResults
- risks (list)
`.trim();

  return runStructured({
    system: systemPrompt,
    user: userPrompt,
    schema: ExperimentSchema,
  });
}
