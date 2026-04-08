import { ProjectDocument } from "./types";

export function normalizeDocuments(docs: ProjectDocument[]): ProjectDocument[] {
  return docs.map((doc) => ({
    ...doc,
    content: doc.content
      .trim()
      .replace(/\r\n/g, "\n")
      .replace(/\n{3,}/g, "\n\n"),
  }));
}
