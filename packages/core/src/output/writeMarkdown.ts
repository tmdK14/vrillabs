import fs from "fs-extra";

export async function writeMarkdown(filePath: string, content: string): Promise<void> {
  await fs.writeFile(filePath, content, "utf-8");
}
