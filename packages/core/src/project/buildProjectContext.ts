import { ProjectDocument } from "./types";
import { ProjectContext } from "./types.context";
import { extractTitle } from "./extractTitle";
import { extractSummary } from "./extractSummary";
import { extractClaims } from "./extractClaims";
import { detectMissingDocs } from "./detectMissingDocs";

export function buildProjectContext(
  projectPath: string,
  docs: ProjectDocument[]
): ProjectContext {
  return {
    projectPath,
    docs,
    title: extractTitle(docs),
    summaryText: extractSummary(docs),
    detectedClaims: extractClaims(docs),
    missingCoreDocs: detectMissingDocs(docs),
  };
}
