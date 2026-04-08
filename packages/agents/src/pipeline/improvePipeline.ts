import path from "path";
import fs from "fs-extra";
import {
  scanProject,
  loadDocuments,
  normalizeDocuments,
  buildProjectContext,
  ensureOutputDir,
  writeJson,
  writeMarkdown,
  renderGapsMarkdown,
  renderHypothesesMarkdown,
  renderExperimentsMarkdown,
} from "@vrillabs/core";
import { runAuditAgents } from "../auditor/index";
import { gapFinderAgent } from "../improve/gapFinderAgent";
import { hypothesisAgent } from "../improve/hypothesisAgent";
import { experimentAgent } from "../improve/experimentAgent";

export async function improvePipeline(projectPath: string): Promise<void> {
  const resolved = path.resolve(projectPath);
  const exists = await fs.pathExists(resolved);
  if (!exists) {
    console.error(`Error: Path does not exist: ${resolved}`);
    process.exit(1);
  }

  // ── Ingest ────────────────────────────────────────────────────────────────
  console.log("Scanning project:", projectPath);
  const paths = await scanProject(resolved);
  const docs = await loadDocuments(paths);
  const normalized = normalizeDocuments(docs);

  console.log("Documents found:", normalized.length);

  const context = buildProjectContext(resolved, normalized);

  console.log("\n--- Project Context ---");
  console.log({
    title: context.title,
    claims: context.detectedClaims.length,
    missingDocs: context.missingCoreDocs,
  });

  // ── Audit ─────────────────────────────────────────────────────────────────
  console.log("\nRunning audit agents...");
  const audit = await runAuditAgents(context);

  console.log(
    `Audit complete — overall: ${audit.overall.score.toFixed(2)} (${audit.overall.verdict})`
  );

  // ── Improve chain ─────────────────────────────────────────────────────────
  console.log("\nIdentifying research gaps...");
  const gaps = await gapFinderAgent(context, audit);
  console.log(`Gaps found: ${gaps.length}`);

  console.log("Generating hypotheses...");
  const hypotheses = await hypothesisAgent(context, gaps);
  console.log(`Hypotheses generated: ${hypotheses.length}`);

  console.log("Designing experiments...");
  const experiments = await experimentAgent(context, hypotheses);
  console.log(`Experiments designed: ${experiments.length}`);

  // ── Output ────────────────────────────────────────────────────────────────
  const outputDir = await ensureOutputDir();

  await Promise.all([
    writeJson(path.join(outputDir, "gaps.json"), gaps),
    writeJson(path.join(outputDir, "hypotheses.json"), hypotheses),
    writeJson(path.join(outputDir, "experiments.json"), experiments),
    writeMarkdown(path.join(outputDir, "gaps.md"), renderGapsMarkdown(gaps)),
    writeMarkdown(
      path.join(outputDir, "hypotheses.md"),
      renderHypothesesMarkdown(hypotheses)
    ),
    writeMarkdown(
      path.join(outputDir, "experiments.md"),
      renderExperimentsMarkdown(experiments)
    ),
  ]);

  console.log("\n✔ Improve files written to:", outputDir);
}
