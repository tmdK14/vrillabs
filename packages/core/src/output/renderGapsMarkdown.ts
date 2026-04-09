import { GapsResult } from "@vrillabs/schemas";

export function renderGapsMarkdown(gaps: GapsResult): string {
  if (!gaps.length) return "# Research Gaps\n\nNo gaps identified.\n";

  const lines: string[] = ["# Research Gaps", ""];

  for (const gap of gaps) {
    lines.push(
      `## ${gap.title}`,
      "",
      gap.description,
      "",
      `**Impact:** ${gap.impact}`,
      "",
      `**Why missing:** ${gap.reasonMissing}`,
      ""
    );
  }

  return lines.join("\n");
}
