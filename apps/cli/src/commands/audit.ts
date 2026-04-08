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
  renderAuditMarkdown,
} from "@vrillabs/core";
import { runAuditAgents } from "@vrillabs/agents";

export async function auditCommand(projectPath: string): Promise<void> {
  const resolved = path.resolve(projectPath);
  const exists = await fs.pathExists(resolved);
  if (!exists) {
    console.error(`Error: Path does not exist: ${resolved}`);
    process.exit(1);
  }

  console.log("Scanning project:", projectPath);
  const paths = await scanProject(resolved);
  const docs = await loadDocuments(paths);
  const normalized = normalizeDocuments(docs);

  console.log("Documents found:", normalized.length);
  console.log(normalized.map((d) => ({ kind: d.kind, path: d.path })));

  const context = buildProjectContext(resolved, normalized);

  console.log("\n--- Project Context ---");
  console.log({
    title: context.title,
    summary: context.summaryText.slice(0, 100) + "...",
    claims: context.detectedClaims.length,
    missingDocs: context.missingCoreDocs,
  });

  console.log("\nRunning AI audit...");
  const auditResult = await runAuditAgents(context);

  if (!auditResult) {
    throw new Error("Audit failed");
  }

  const outputDir = await ensureOutputDir();

  await writeJson(path.join(outputDir, "audit.json"), auditResult);

  const markdown = renderAuditMarkdown(context, auditResult);
  await writeMarkdown(path.join(outputDir, "audit-report.md"), markdown);

  console.log("\n✔ Audit files written to:", outputDir);
}
