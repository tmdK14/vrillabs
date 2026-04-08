import { ProjectDocument } from "./types";

export function extractTitle(docs: ProjectDocument[]): string | undefined {
  const readme = docs.find((d) => d.kind === "readme");
  const source = readme ?? docs[0];
  if (!source) return undefined;

  for (const line of source.content.split("\n")) {
    const match = line.match(/^#\s+(.+)/);
    if (match) return match[1].trim();
  }

  const firstLine = source.content.split("\n").find((l) => l.trim().length > 0);
  return firstLine?.trim();
}
