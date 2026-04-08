import { glob } from "glob";
import path from "path";

export async function scanProject(projectPath: string): Promise<string[]> {
  const resolved = path.resolve(projectPath);
  const files = await glob("**/*.md", {
    cwd: resolved,
    absolute: true,
    nodir: true,
  });
  return files;
}
