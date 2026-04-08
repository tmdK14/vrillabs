import path from "path";
import { improvePipeline } from "@vrillabs/agents";

export async function improveCommand(projectPath: string): Promise<void> {
  const resolved = path.resolve(projectPath);
  await improvePipeline(resolved);
}
