/**
 * Input validation for the analysis engine.
 */
export interface ValidationResult {
    valid: boolean;
    errors: string[];
    warnings: string[];
}
/**
 * Validates the input before sending to the analysis engine.
 */
export declare function validateInput(labData: unknown, patientContext?: unknown): ValidationResult;
/**
 * Validates that an API key is present and has the expected format.
 */
export declare function validateApiKey(apiKey: string | undefined): void;
//# sourceMappingURL=validators.d.ts.map