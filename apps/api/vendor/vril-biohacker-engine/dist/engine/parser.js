"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.cleanResponse = cleanResponse;
exports.parseAnalysisResponse = parseAnalysisResponse;
const analysis_schema_1 = require("../schemas/analysis.schema");
const zod_1 = require("zod");
/**
 * Cleans a raw Claude response string into parseable JSON.
 * Handles markdown code fences, leading/trailing text, BOM, etc.
 */
function cleanResponse(raw) {
    let cleaned = raw.trim();
    // Remove BOM
    cleaned = cleaned.replace(/^\uFEFF/, "");
    // Remove markdown code fences: ```json ... ``` or ``` ... ```
    cleaned = cleaned.replace(/^```(?:json)?\s*\n?/i, "");
    cleaned = cleaned.replace(/\n?```\s*$/i, "");
    // If the response has text before the first {, strip it
    const firstBrace = cleaned.indexOf("{");
    if (firstBrace > 0) {
        cleaned = cleaned.slice(firstBrace);
    }
    // If there's text after the last }, strip it
    const lastBrace = cleaned.lastIndexOf("}");
    if (lastBrace !== -1 && lastBrace < cleaned.length - 1) {
        cleaned = cleaned.slice(0, lastBrace + 1);
    }
    return cleaned.trim();
}
/**
 * Parses a cleaned JSON string into a validated AnalysisResult.
 * Throws descriptive errors on failure.
 */
function parseAnalysisResponse(raw) {
    const cleaned = cleanResponse(raw);
    let parsed;
    try {
        parsed = JSON.parse(cleaned);
    }
    catch (err) {
        const message = err instanceof Error ? err.message : String(err);
        throw new Error(`Failed to parse Claude response as JSON: ${message}\n\nCleaned response (first 500 chars):\n${cleaned.slice(0, 500)}`);
    }
    // Normalize Claude variants → schema-expected values before validation
    try {
        if (Array.isArray(parsed?.monitoredIssues)) {
            for (const issue of parsed.monitoredIssues) {
                if (Array.isArray(issue?.markers)) {
                    for (const m of issue.markers) {
                        if (m.status === 'inRange') m.status = 'normal';
                        if (m.status === 'in_range') m.status = 'normal';
                        if (m.status === 'outOfRange') m.status = 'out_of_range';
                    }
                }
            }
        }
    } catch { /* normalisation is best-effort */ }
    try {
        return analysis_schema_1.AnalysisResultSchema.parse(parsed);
    }
    catch (err) {
        if (err instanceof zod_1.ZodError) {
            const issues = err.issues
                .map((i) => `  - ${i.path.join(".")}: ${i.message}`)
                .join("\n");
            throw new Error(`Analysis response failed schema validation:\n${issues}`);
        }
        throw err;
    }
}
//# sourceMappingURL=parser.js.map