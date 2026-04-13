"use strict";
/**
 * Input validation for the analysis engine.
 */
Object.defineProperty(exports, "__esModule", { value: true });
exports.validateInput = validateInput;
exports.validateApiKey = validateApiKey;
/**
 * Validates the input before sending to the analysis engine.
 */
function validateInput(labData, patientContext) {
    const errors = [];
    const warnings = [];
    // labData must be a non-null object
    if (labData === null || labData === undefined) {
        errors.push("labData is required");
    }
    else if (typeof labData !== "object" || Array.isArray(labData)) {
        errors.push("labData must be a plain object (key-value pairs of biomarker results)");
    }
    else {
        const entries = Object.entries(labData);
        if (entries.length === 0) {
            errors.push("labData must contain at least one biomarker");
        }
        for (const [key, value] of entries) {
            if (!key || key.trim() === "") {
                errors.push("labData contains an empty key");
                continue;
            }
            if (value === null || value === undefined) {
                warnings.push(`labData["${key}"] is null/undefined — it will be skipped`);
            }
            else if (typeof value !== "number" &&
                typeof value !== "string" &&
                !(typeof value === "object" && "value" in value)) {
                warnings.push(`labData["${key}"] has unexpected type "${typeof value}" — it may not parse correctly`);
            }
        }
    }
    // patientContext is optional but must be an object if provided
    if (patientContext !== undefined && patientContext !== null) {
        if (typeof patientContext !== "object" || Array.isArray(patientContext)) {
            errors.push("patientContext must be a plain object if provided");
        }
    }
    return {
        valid: errors.length === 0,
        errors,
        warnings,
    };
}
/**
 * Validates that an API key is present and has the expected format.
 */
function validateApiKey(apiKey) {
    if (!apiKey || apiKey.trim() === "") {
        throw new Error("Anthropic API key is required. Pass it via the apiKey parameter or set the ANTHROPIC_API_KEY environment variable.");
    }
}
//# sourceMappingURL=validators.js.map