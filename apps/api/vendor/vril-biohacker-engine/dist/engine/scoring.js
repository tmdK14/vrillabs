"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.scoreMarker = scoreMarker;
exports.scoreBiomarkers = scoreBiomarkers;
const constants_1 = require("../utils/constants");
const normalize_1 = require("../utils/normalize");
/**
 * Scores a single biomarker value against its reference ranges.
 *
 * Scoring logic:
 * - Within optimal range → 100
 * - Within conventional but outside optimal → 50-80 (proportional to distance)
 * - Outside conventional range → 0-40 (proportional to severity)
 */
function scoreMarker(name, value, referenceOverride) {
    const ref = referenceOverride ?? (0, normalize_1.findBiomarkerReference)(name);
    if (!ref) {
        return { name, value, status: "normal", score: 75 };
    }
    const [optLow, optHigh] = ref.optimalRange;
    const [convLow, convHigh] = ref.conventionalRange;
    // Within optimal
    if (value >= optLow && value <= optHigh) {
        return { name, value, status: "optimal", score: 100 };
    }
    // Within conventional but outside optimal
    if (value >= convLow && value <= convHigh) {
        // How far from optimal as a fraction of the conventional band
        let distance;
        if (value < optLow) {
            distance = (optLow - value) / (optLow - convLow || 1);
        }
        else {
            distance = (value - optHigh) / (convHigh - optHigh || 1);
        }
        const score = Math.round(80 - distance * 30); // 50-80
        return { name, value, status: "suboptimal", score: Math.max(50, score) };
    }
    // Outside conventional range
    let severity;
    if (value < convLow) {
        severity = Math.min((convLow - value) / (convLow || 1), 1);
    }
    else {
        severity = Math.min((value - convHigh) / (convHigh || 1), 1);
    }
    if (severity > 0.5) {
        return { name, value, status: "critical", score: Math.round(10 - severity * 10) };
    }
    return { name, value, status: "out_of_range", score: Math.round(40 - severity * 30) };
}
/**
 * Scores a set of biomarkers and returns individual + aggregate scores.
 */
function scoreBiomarkers(labData) {
    const markers = [];
    for (const [name, raw] of Object.entries(labData)) {
        const value = typeof raw === "number" ? raw : raw.value;
        markers.push(scoreMarker(name, value));
    }
    // Aggregate by category
    const categoryScores = {};
    for (const cat of constants_1.BIOMARKER_CATEGORIES) {
        const catMarkers = markers.filter((m) => cat.markers.some((ref) => ref.name.toLowerCase() === m.name.toLowerCase()));
        if (catMarkers.length > 0) {
            categoryScores[cat.category] =
                Math.round(catMarkers.reduce((sum, m) => sum + m.score, 0) / catMarkers.length);
        }
    }
    const overallScore = markers.length > 0
        ? Math.round(markers.reduce((sum, m) => sum + m.score, 0) / markers.length)
        : 0;
    return { markers, overallScore, categoryScores };
}
//# sourceMappingURL=scoring.js.map