import { type AnalysisResult } from "../schemas/analysis.schema";
/**
 * Cleans a raw Claude response string into parseable JSON.
 * Handles markdown code fences, leading/trailing text, BOM, etc.
 */
export declare function cleanResponse(raw: string): string;
/**
 * Parses a cleaned JSON string into a validated AnalysisResult.
 * Throws descriptive errors on failure.
 */
export declare function parseAnalysisResponse(raw: string): AnalysisResult;
//# sourceMappingURL=parser.d.ts.map