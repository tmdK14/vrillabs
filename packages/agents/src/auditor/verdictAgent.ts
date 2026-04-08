import { AuditSection, VerdictResult, VerdictSchema } from "@vrillabs/schemas";
import { runStructured } from "../shared/runStructured";

const systemPrompt = `You are synthesizing a final verdict for a research project audit.

You have received independent scores for novelty, methodology, and reproducibility.

Your job is to:
- Compute an overall score that reflects the weighted reality of all three dimensions
- Assign a verdict: "valid", "invalid", or "high-risk"
- Write a concise, critical summary of the project's overall standing
- Produce concrete, actionable recommendations

Verdict rules:
- "valid"     → strong across all three dimensions, no major gaps
- "high-risk" → passes some dimensions but has significant weaknesses
- "invalid"   → fails to meet basic standards in one or more dimensions

Return ONLY valid JSON.
No explanation.
No markdown.`;

function computeAverageScore(
  novelty: AuditSection,
  methodology: AuditSection,
  reproducibility: AuditSection
): number {
  return parseFloat(
    ((novelty.score + methodology.score + reproducibility.score) / 3).toFixed(2)
  );
}

function ruleBasedVerdict(
  avg: number
): "valid" | "invalid" | "high-risk" {
  if (avg < 0.4) return "invalid";
  if (avg < 0.7) return "high-risk";
  return "valid";
}

export async function verdictAgent({
  novelty,
  methodology,
  reproducibility,
}: {
  novelty: AuditSection;
  methodology: AuditSection;
  reproducibility: AuditSection;
}): Promise<VerdictResult> {
  const avgScore = computeAverageScore(novelty, methodology, reproducibility);
  const ruleVerdict = ruleBasedVerdict(avgScore);

  const userPrompt = `
Novelty Score: ${novelty.score.toFixed(2)}
Novelty Weaknesses: ${novelty.weaknesses.join(", ") || "None"}
Novelty Missing: ${novelty.missingItems.join(", ") || "None"}

Methodology Score: ${methodology.score.toFixed(2)}
Methodology Weaknesses: ${methodology.weaknesses.join(", ") || "None"}
Methodology Missing: ${methodology.missingItems.join(", ") || "None"}

Reproducibility Score: ${reproducibility.score.toFixed(2)}
Reproducibility Weaknesses: ${reproducibility.weaknesses.join(", ") || "None"}
Reproducibility Missing: ${reproducibility.missingItems.join(", ") || "None"}

Computed average score: ${avgScore}
Rule-based verdict: ${ruleVerdict}

You must use exactly ${avgScore} as the overall score.
You must use exactly "${ruleVerdict}" as the verdict.

Write an overall summary and produce actionable recommendations.

Return this exact JSON shape:
{
  "overall": {
    "score": ${avgScore},
    "verdict": "${ruleVerdict}",
    "summary": "<your summary here>"
  },
  "recommendations": ["<recommendation 1>", "<recommendation 2>", "..."]
}
`.trim();

  return runStructured({
    system: systemPrompt,
    user: userPrompt,
    schema: VerdictSchema,
  });
}
