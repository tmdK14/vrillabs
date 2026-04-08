import { ProjectDocument } from "./types";

export type ProjectContext = {
  projectPath: string;
  title?: string;
  docs: ProjectDocument[];
  summaryText: string;
  detectedClaims: string[];
  missingCoreDocs: string[];
};
