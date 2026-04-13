import { type BiomarkerReference } from "../utils/constants";
export type MarkerStatus = "optimal" | "normal" | "suboptimal" | "out_of_range" | "critical";
export interface MarkerScore {
    name: string;
    value: number;
    status: MarkerStatus;
    score: number;
}
/**
 * Scores a single biomarker value against its reference ranges.
 *
 * Scoring logic:
 * - Within optimal range → 100
 * - Within conventional but outside optimal → 50-80 (proportional to distance)
 * - Outside conventional range → 0-40 (proportional to severity)
 */
export declare function scoreMarker(name: string, value: number, referenceOverride?: BiomarkerReference): MarkerScore;
/**
 * Scores a set of biomarkers and returns individual + aggregate scores.
 */
export declare function scoreBiomarkers(labData: Record<string, number | {
    value: number;
}>): {
    markers: MarkerScore[];
    overallScore: number;
    categoryScores: Record<string, number>;
};
//# sourceMappingURL=scoring.d.ts.map