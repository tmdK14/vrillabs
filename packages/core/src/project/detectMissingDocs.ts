import { ProjectDocument } from "./types";

const CORE_DOC_KINDS: ProjectDocument["kind"][] = [
  "readme",
  "methods",
  "protocol",
  "hypothesis",
];

export function detectMissingDocs(docs: ProjectDocument[]): string[] {
  const present = new Set(docs.map((d) => d.kind));
  return CORE_DOC_KINDS.filter((kind) => !present.has(kind));
}
