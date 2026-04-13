"use strict";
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
Object.defineProperty(exports, "__esModule", { value: true });
exports.parseAnalysisResponse = exports.cleanResponse = exports.buildUserMessage = exports.SYSTEM_PROMPT = exports.DEFAULT_TEMPERATURE = exports.DEFAULT_MAX_TOKENS = exports.DEFAULT_MODEL = exports.ALL_BIOMARKER_NAMES = exports.BIOMARKER_CATEGORIES = exports.scoreBiomarkers = exports.scoreMarker = exports.validateApiKey = exports.validateInput = exports.findBiomarkerReference = exports.normalizeLabData = exports.AnalysisResultSchema = exports.callClaude = exports.generatePrompt = exports.analyzeBiohackerLab = void 0;
// ─── Core ──────────────────────────────────────────────────────────────────────
var analyze_1 = require("./engine/analyze");
Object.defineProperty(exports, "analyzeBiohackerLab", { enumerable: true, get: function () { return analyze_1.analyzeBiohackerLab; } });
Object.defineProperty(exports, "generatePrompt", { enumerable: true, get: function () { return analyze_1.generatePrompt; } });
Object.defineProperty(exports, "callClaude", { enumerable: true, get: function () { return analyze_1.callClaude; } });
// ─── Schemas & types ───────────────────────────────────────────────────────────
var analysis_schema_1 = require("./schemas/analysis.schema");
Object.defineProperty(exports, "AnalysisResultSchema", { enumerable: true, get: function () { return analysis_schema_1.AnalysisResultSchema; } });
// ─── Utilities ─────────────────────────────────────────────────────────────────
var normalize_1 = require("./utils/normalize");
Object.defineProperty(exports, "normalizeLabData", { enumerable: true, get: function () { return normalize_1.normalizeLabData; } });
Object.defineProperty(exports, "findBiomarkerReference", { enumerable: true, get: function () { return normalize_1.findBiomarkerReference; } });
var validators_1 = require("./utils/validators");
Object.defineProperty(exports, "validateInput", { enumerable: true, get: function () { return validators_1.validateInput; } });
Object.defineProperty(exports, "validateApiKey", { enumerable: true, get: function () { return validators_1.validateApiKey; } });
var scoring_1 = require("./engine/scoring");
Object.defineProperty(exports, "scoreMarker", { enumerable: true, get: function () { return scoring_1.scoreMarker; } });
Object.defineProperty(exports, "scoreBiomarkers", { enumerable: true, get: function () { return scoring_1.scoreBiomarkers; } });
// ─── Constants & reference data ────────────────────────────────────────────────
var constants_1 = require("./utils/constants");
Object.defineProperty(exports, "BIOMARKER_CATEGORIES", { enumerable: true, get: function () { return constants_1.BIOMARKER_CATEGORIES; } });
Object.defineProperty(exports, "ALL_BIOMARKER_NAMES", { enumerable: true, get: function () { return constants_1.ALL_BIOMARKER_NAMES; } });
Object.defineProperty(exports, "DEFAULT_MODEL", { enumerable: true, get: function () { return constants_1.DEFAULT_MODEL; } });
Object.defineProperty(exports, "DEFAULT_MAX_TOKENS", { enumerable: true, get: function () { return constants_1.DEFAULT_MAX_TOKENS; } });
Object.defineProperty(exports, "DEFAULT_TEMPERATURE", { enumerable: true, get: function () { return constants_1.DEFAULT_TEMPERATURE; } });
// ─── Prompt (for advanced usage) ───────────────────────────────────────────────
var prompt_1 = require("./engine/prompt");
Object.defineProperty(exports, "SYSTEM_PROMPT", { enumerable: true, get: function () { return prompt_1.SYSTEM_PROMPT; } });
Object.defineProperty(exports, "buildUserMessage", { enumerable: true, get: function () { return prompt_1.buildUserMessage; } });
// ─── Parser (for advanced usage) ───────────────────────────────────────────────
var parser_1 = require("./engine/parser");
Object.defineProperty(exports, "cleanResponse", { enumerable: true, get: function () { return parser_1.cleanResponse; } });
Object.defineProperty(exports, "parseAnalysisResponse", { enumerable: true, get: function () { return parser_1.parseAnalysisResponse; } });
//# sourceMappingURL=index.js.map