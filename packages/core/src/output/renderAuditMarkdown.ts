import { AuditResult } from "@vrillabs/schemas";
import { ProjectContext } from "../project/types.context";

function pct(score: number): string {
  return `${Math.round(score * 100)}%`;
}

function section(title: string, data: AuditResult["novelty"]): string {
  const lines: string[] = [
    `## ${title} — ${pct(data.score)}`,
    "",
    `**Rationale:** ${data.rationale}`,
    "",
  ];
  if (data.strengths.length) {
    lines.push("**Strengths:**", ...data.strengths.map((s) => `- ${s}`), "");
  }
  if (data.weaknesses.length) {
    lines.push("**Weaknesses:**", ...data.weaknesses.map((w) => `- ${w}`), "");
  }
  if (data.missingItems.length) {
    lines.push(
      "**Missing items:**",
      ...data.missingItems.map((m) => `- ${m}`),
      ""
    );
  }
  return lines.join("\n");
}

export function renderAuditMarkdown(
  context: ProjectContext,
  result: AuditResult
): string {
  const lines: string[] = [
    `# Audit Report — ${context.title ?? context.projectPath}`,
    "",
    `**Overall score:** ${pct(result.overall.score)} — \`${result.overall.verdict}\``,
    "",
    `> ${result.overall.summary}`,
    "",
  ];

  lines.push(section("Novelty", result.novelty));
  lines.push(section("Methodology", result.methodology));
  lines.push(section("Reproducibility", result.reproducibility));

  if (result.recommendations.length) {
    lines.push(
      "## Recommendations",
      "",
      ...result.recommendations.map((r) => `- ${r}`),
      ""
    );
  }

  return lines.join("\n");
}
