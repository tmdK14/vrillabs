import path from "path";
import fs from "fs-extra";
import { ProjectDocument } from "./types";

function classifyDocument(filePath: string): ProjectDocument["kind"] {
  const name = path.basename(filePath).toLowerCase();
  if (name.includes("readme")) return "readme";
  if (name.includes("protocol")) return "protocol";
  if (name.includes("method")) return "methods";
  if (name.includes("hypothesis")) return "hypothesis";
  if (name.includes("paper")) return "paper";
  return "other";
}

export async function loadDocuments(paths: string[]): Promise<ProjectDocument[]> {
  return Promise.all(
    paths.map(async (filePath) => {
      const content = await fs.readFile(filePath, "utf-8");
      return {
        path: filePath,
        kind: classifyDocument(filePath),
        content,
      } satisfies ProjectDocument;
    })
  );
}
