import { HypothesisResult } from "@vrillabs/schemas";

export function renderHypothesesMarkdown(hypotheses: HypothesisResult): string {
  if (!hypotheses.length)
    return "# Hypotheses\n\nNo hypotheses generated.\n";

  const lines: string[] = ["# Hypotheses", ""];

  for (const h of hypotheses) {
    lines.push(
      `## ${h.title}`,
      "",
      `**Statement:** ${h.statement}`,
      "",
      `**Reasoning:** ${h.reasoning}`,
      "",
      `**Null hypothesis:** ${h.nullHypothesis}`,
      "",
      `**Falsification criteria:** ${h.falsificationCriteria}`,
      ""
    );
  }

  return lines.join("\n");
}
