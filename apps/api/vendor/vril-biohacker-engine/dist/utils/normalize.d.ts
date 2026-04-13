import { type BiomarkerReference } from "./constants";
/**
 * Normalizes raw lab data into a consistent format.
 * Handles common variations in biomarker naming, casing, and structure.
 */
export declare function normalizeLabData(labData: Record<string, unknown>): Record<string, {
    value: number;
    unit?: string;
}>;
/**
 * Normalizes a biomarker name by trimming, lowering, and removing
 * common variations so lookup against reference data works.
 */
export declare function normalizeMarkerName(name: string): string;
/**
 * Attempts to find the reference data for a given marker name.
 */
export declare function findBiomarkerReference(name: string): BiomarkerReference | undefined;
//# sourceMappingURL=normalize.d.ts.map