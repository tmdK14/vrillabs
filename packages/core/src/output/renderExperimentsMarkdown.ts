import { ExperimentResult } from "@vrillabs/schemas";

export function renderExperimentsMarkdown(
  experiments: ExperimentResult
): string {
  if (!experiments.length)
    return "# Experiments\n\nNo experiments designed.\n";

  const lines: string[] = ["# Experiments", ""];

  for (const exp of experiments) {
    lines.push(`## ${exp.title}`, "", `**Goal:** ${exp.goal}`, "");

    if (exp.materials.length) {
      lines.push(
        "**Materials:**",
        ...exp.materials.map((m) => `- ${m}`),
        ""
      );
    }
    if (exp.procedure.length) {
      lines.push(
        "**Procedure:**",
        ...exp.procedure.map((p, i) => `${i + 1}. ${p}`),
        ""
      );
    }
    if (exp.controls.length) {
      lines.push(
        "**Controls:**",
        ...exp.controls.map((c) => `- ${c}`),
        ""
      );
    }
    if (exp.metrics.length) {
      lines.push(
        "**Metrics:**",
        ...exp.metrics.map((m) => `- ${m}`),
        ""
      );
    }
    lines.push(
      `**Expected results:** ${exp.expectedResults}`,
      ""
    );
    if (exp.risks.length) {
      lines.push("**Risks:**", ...exp.risks.map((r) => `- ${r}`), "");
    }
  }

  return lines.join("\n");
}
