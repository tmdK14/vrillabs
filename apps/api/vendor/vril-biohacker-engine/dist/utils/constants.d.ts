/**
 * Biomarker categories, reference ranges, and optimal ranges
 * for the biohacker analysis engine.
 */
export declare const DEFAULT_MODEL = "claude-opus-4-5";
export declare const DEFAULT_MAX_TOKENS = 10000;
export declare const DEFAULT_TEMPERATURE = 0;
export interface BiomarkerReference {
    name: string;
    unit: string;
    conventionalRange: [number, number];
    optimalRange: [number, number];
}
export interface BiomarkerCategory {
    category: string;
    markers: BiomarkerReference[];
}
export declare const BIOMARKER_CATEGORIES: BiomarkerCategory[];
export declare const ALL_BIOMARKER_NAMES: string[];
//# sourceMappingURL=constants.d.ts.map