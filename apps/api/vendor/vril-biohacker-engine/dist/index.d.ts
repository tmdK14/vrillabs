/**
 * vril-biohacker-engine
 *
 * Standalone biohacker lab analysis engine powered by Claude AI.
 * Produces a Superpower-style action plan from bloodwork data.
 *
 * @example
 * ```ts
 * import { analyzeBiohackerLab } from "vril-biohacker-engine";
 *
 * const result = await analyzeBiohackerLab({
 *   labData: { "Glucose (Fasting)": 92, "HbA1c": 5.4 },
 *   patientContext: { age: 35, sex: "male" },
 *   apiKey: process.env.ANTHROPIC_API_KEY,
 * });
 * ```
 */
export { analyzeBiohackerLab, generatePrompt, callClaude, } from "./engine/analyze";
export type { AnalyzeOptions, AnalyzeResponse, AnalyzeSuccess, AnalyzeFailure, CallLLMOptions, CallLLMResult, TokenUsage, } from "./engine/analyze";
export { AnalysisResultSchema } from "./schemas/analysis.schema";
export type { AnalysisResult, HealthReport, CategoryGrade, MonitoredIssue, IssueMarker, RecommendedAction, Protocol, NutritionRecommendation, PeptideProtocol, Supplement, DiagnosticTest, } from "./schemas/analysis.schema";
export { normalizeLabData, findBiomarkerReference } from "./utils/normalize";
export { validateInput, validateApiKey } from "./utils/validators";
export { scoreMarker, scoreBiomarkers } from "./engine/scoring";
export type { MarkerScore, MarkerStatus } from "./engine/scoring";
export { BIOMARKER_CATEGORIES, ALL_BIOMARKER_NAMES, DEFAULT_MODEL, DEFAULT_MAX_TOKENS, DEFAULT_TEMPERATURE, } from "./utils/constants";
export type { BiomarkerReference, BiomarkerCategory } from "./utils/constants";
export { SYSTEM_PROMPT, buildUserMessage } from "./engine/prompt";
export { cleanResponse, parseAnalysisResponse } from "./engine/parser";
//# sourceMappingURL=index.d.ts.map