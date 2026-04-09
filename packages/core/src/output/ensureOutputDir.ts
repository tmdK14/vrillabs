import path from "path";
import fs from "fs-extra";

export async function ensureOutputDir(base?: string): Promise<string> {
  const outputDir = path.join(base ?? process.cwd(), "vril-output");
  await fs.ensureDir(outputDir);
  return outputDir;
}
