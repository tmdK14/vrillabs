import { ProjectContext, generateAuditHints } from "@vrillabs/core";
import { AuditResult } from "@vrillabs/schemas";
import { noveltyAgent } from "./noveltyAgent";
import { methodologyAgent } from "./methodologyAgent";
import { reproducibilityAgent } from "./reproducibilityAgent";
import { verdictAgent } from "./verdictAgent";

export { combinedAuditAgent } from "./combinedAuditAgent";
export { noveltyAgent } from "./noveltyAgent";
export { methodologyAgent } from "./methodologyAgent";
export { reproducibilityAgent } from "./reproducibilityAgent";
export { verdictAgent } from "./verdictAgent";

export async function runAuditAgents(
  context: ProjectContext
): Promise<AuditResult> {
  const hints = generateAuditHints(context);

  console.log("  → Running dimension agents in parallel...");
  const [novelty, methodology, reproducibility] = await Promise.all([
    noveltyAgent(context, hints),
    methodologyAgent(context, hints),
    reproducibilityAgent(context, hints),
  ]);

  console.log("  → Running verdict agent...");
  const { overall, recommendations } = await verdictAgent({
    novelty,
    methodology,
    reproducibility,
  });

  return {
    novelty,
    methodology,
    reproducibility,
    overall,
    recommendations,
  };
}
