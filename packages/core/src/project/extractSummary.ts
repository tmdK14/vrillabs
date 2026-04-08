import { ProjectDocument } from "./types";

const MARKDOWN_SYMBOLS = /[#*_`>~\-]+/g;

export function extractSummary(docs: ProjectDocument[]): string {
  const source = docs.find((d) => d.kind === "readme") ?? docs[0];
  if (!source) return "";

  const cleaned = source.content
    .replace(MARKDOWN_SYMBOLS, "")
    .replace(/\[([^\]]+)\]\([^)]+\)/g, "$1")
    .split("\n")
    .map((l) => l.trim())
    .filter((l) => l.length > 0)
    .join(" ");

  return cleaned.slice(0, 400).trim();
}
