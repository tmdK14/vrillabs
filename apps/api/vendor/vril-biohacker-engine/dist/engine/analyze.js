"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.callClaude = callClaude;
exports.generatePrompt = generatePrompt;
exports.analyzeBiohackerLab = analyzeBiohackerLab;
const sdk_1 = __importDefault(require("@anthropic-ai/sdk"));
const prompt_1 = require("./prompt");
const parser_1 = require("./parser");
const normalize_1 = require("../utils/normalize");
const validators_1 = require("../utils/validators");
const constants_1 = require("../utils/constants");
/**
 * Abstract LLM call layer. Currently uses Anthropic Claude.
 * Swap this function to switch providers (OpenAI, local model, etc.).
 */
async function callClaude(options) {
    const client = new sdk_1.default({ apiKey: options.apiKey });
    const model = options.model ?? constants_1.DEFAULT_MODEL;
    const response = await client.messages.create({
        model,
        max_tokens: options.maxTokens ?? constants_1.DEFAULT_MAX_TOKENS,
        temperature: options.temperature ?? constants_1.DEFAULT_TEMPERATURE,
        system: options.system,
        messages: [{ role: "user", content: options.userInput }],
    });
    const textBlocks = response.content.filter((b) => b.type === "text");
    if (textBlocks.length === 0) {
        throw new Error("Claude returned no text content in response");
    }
    const usage = {
        inputTokens: response.usage.input_tokens,
        outputTokens: response.usage.output_tokens,
        totalTokens: response.usage.input_tokens + response.usage.output_tokens,
    };
    return { text: textBlocks.map((b) => b.text).join("\n"), usage, model };
}
// ─── Prompt generator (for debugging / preview) ───────────────────────────────
/**
 * Returns the final prompt strings that would be sent to Claude,
 * without actually calling the API. Useful for debugging and previewing.
 */
function generatePrompt(options) {
    const normalized = (0, normalize_1.normalizeLabData)(options.labData);
    return {
        system: prompt_1.SYSTEM_PROMPT,
        user: (0, prompt_1.buildUserMessage)(normalized, options.patientContext),
    };
}
// ─── Core analysis function ────────────────────────────────────────────────────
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
async function analyzeBiohackerLab(options) {
    const { debug = false } = options;
    const startTime = Date.now();
    try {
        // 1. Resolve API key
        const apiKey = options.apiKey ?? process.env.ANTHROPIC_API_KEY;
        (0, validators_1.validateApiKey)(apiKey);
        // 2. Validate inputs
        const validation = (0, validators_1.validateInput)(options.labData, options.patientContext);
        if (!validation.valid) {
            return {
                success: false,
                error: `Input validation failed:\n${validation.errors.join("\n")}`,
            };
        }
        if (debug && validation.warnings.length > 0) {
            console.warn("[biohacker-engine] Validation warnings:");
            validation.warnings.forEach((w) => console.warn(`  ⚠ ${w}`));
        }
        // 3. Normalize lab data
        const normalized = (0, normalize_1.normalizeLabData)(options.labData);
        if (debug) {
            console.log("[biohacker-engine] Normalized lab data:", JSON.stringify(normalized, null, 2));
        }
        // 4. Build prompt
        const userMessage = (0, prompt_1.buildUserMessage)(normalized, options.patientContext);
        // 5. Call Claude
        if (debug) {
            console.log("[biohacker-engine] Calling Claude...");
        }
        const llmResult = await callClaude({
            system: prompt_1.SYSTEM_PROMPT,
            userInput: userMessage,
            apiKey: apiKey,
            model: options.model,
            temperature: options.temperature,
            maxTokens: options.maxTokens,
        });
        if (debug) {
            console.log("[biohacker-engine] Raw response length:", llmResult.text.length);
            console.log("[biohacker-engine] Raw response (first 500 chars):", llmResult.text.slice(0, 500));
            console.log("[biohacker-engine] Token usage:", llmResult.usage);
        }
        // 6. Parse and validate response
        const analysisResult = (0, parser_1.parseAnalysisResponse)(llmResult.text);
        if (debug) {
            const elapsed = Date.now() - startTime;
            console.log(`[biohacker-engine] Analysis complete in ${elapsed}ms`);
            console.log(`[biohacker-engine] Overall score: ${analysisResult.healthReport.score}`);
        }
        return {
            success: true,
            data: analysisResult,
            usage: llmResult.usage,
            model: llmResult.model,
        };
    }
    catch (err) {
        const errorMessage = err instanceof Error ? err.message : String(err);
        if (debug) {
            console.error("[biohacker-engine] Analysis failed:", errorMessage);
            if (err instanceof Error && err.stack) {
                console.error("[biohacker-engine] Stack:", err.stack);
            }
        }
        return {
            success: false,
            error: errorMessage,
        };
    }
}
//# sourceMappingURL=analyze.js.map