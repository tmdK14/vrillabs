import { ProjectDocument } from "./types";

const CLAIM_PATTERNS = [
  "we propose",
  "we show",
  "we demonstrate",
  "this paper",
  "our method",
];

const MAX_CLAIMS = 10;

export function extractClaims(docs: ProjectDocument[]): string[] {
  const claims: string[] = [];

  for (const doc of docs) {
    for (const line of doc.content.split("\n")) {
      const lower = line.toLowerCase();
      const matches = CLAIM_PATTERNS.some((p) => lower.includes(p));
      if (matches) {
        claims.push(line.trim());
        if (claims.length >= MAX_CLAIMS) return claims;
      }
    }
  }

  return claims;
}
