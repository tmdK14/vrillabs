import type { AnalysisResult } from "../schemas/analysis.schema";
export interface AnalyzeOptions {
    /** Raw lab data as key-value pairs (marker name → value or {value, unit}). */
    labData: Record<string, unknown>;
    /** Optional patient context (age, sex, goals, medications, symptoms, etc.). */
    patientContext?: Record<string, unknown>;
    /** Anthropic API key. Falls back to ANTHROPIC_API_KEY env var. */
    apiKey?: string;
    /** Model to use. Defaults to "claude-opus-4-5". */
    model?: string;
    /** Temperature for generation. Defaults to 0 (deterministic). */
    temperature?: number;
    /** Max tokens for Claude response. Defaults to 5000. */
    maxTokens?: number;
    /** Enable debug logging of raw responses and timing. */
    debug?: boolean;
}
export type AnalyzeSuccess = {
    success: true;
    data: AnalysisResult;
    usage: TokenUsage;
    model: string;
};
export type AnalyzeFailure = {
    success: false;
    error: string;
};
export type AnalyzeResponse = AnalyzeSuccess | AnalyzeFailure;
export interface CallLLMOptions {
    system: string;
    userInput: string;
    apiKey: string;
    model?: string;
    temperature?: number;
    maxTokens?: number;
}
export interface TokenUsage {
    inputTokens: number;
    outputTokens: number;
    totalTokens: number;
}
export interface CallLLMResult {
    text: string;
    usage: TokenUsage;
    model: string;
}
/**
 * Abstract LLM call layer. Currently uses Anthropic Claude.
 * Swap this function to switch providers (OpenAI, local model, etc.).
 */
export declare function callClaude(options: CallLLMOptions): Promise<CallLLMResult>;
/**
 * Returns the final prompt strings that would be sent to Claude,
 * without actually calling the API. Useful for debugging and previewing.
 */
export declare function generatePrompt(options: {
    labData: Record<string, unknown>;
    patientContext?: Record<string, unknown>;
}): {
    system: string;
    user: string;
};
/**
 * Analyzes biohacker lab data using Claude AI.
 *
 * @example
 * ```ts
 * const result = await analyzeBiohackerLab({
 *   labData: { "Glucose (Fasting)": 92, "HbA1c": 5.4, "TSH": 2.1 },
 *   patientContext: { age: 35, sex: "male", goals: ["longevity", "performance"] },
 *   apiKey: process.env.ANTHROPIC_API_KEY,
 * });
 *
 * if (result.success) {
 *   console.log(result.data.summary.overallScore);
 * }
 * ```
 */
export declare function analyzeBiohackerLab(options: AnalyzeOptions): Promise<AnalyzeResponse>;
//# sourceMappingURL=analyze.d.ts.map