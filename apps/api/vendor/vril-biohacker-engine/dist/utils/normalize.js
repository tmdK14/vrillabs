"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.normalizeLabData = normalizeLabData;
exports.normalizeMarkerName = normalizeMarkerName;
exports.findBiomarkerReference = findBiomarkerReference;
const constants_1 = require("./constants");
/**
 * Normalizes raw lab data into a consistent format.
 * Handles common variations in biomarker naming, casing, and structure.
 */
function normalizeLabData(labData) {
    const normalized = {};
    for (const [key, raw] of Object.entries(labData)) {
        const normalizedKey = normalizeMarkerName(key);
        if (typeof raw === "number") {
            normalized[normalizedKey] = { value: raw };
        }
        else if (typeof raw === "string") {
            const parsed = parseNumericString(raw);
            if (parsed !== null) {
                normalized[normalizedKey] = { value: parsed };
            }
        }
        else if (isMarkerObject(raw)) {
            const value = typeof raw.value === "number"
                ? raw.value
                : parseNumericString(String(raw.value));
            if (value !== null) {
                normalized[normalizedKey] = {
                    value,
                    unit: typeof raw.unit === "string" ? raw.unit : undefined,
                };
            }
        }
    }
    return normalized;
}
/**
 * Normalizes a biomarker name by trimming, lowering, and removing
 * common variations so lookup against reference data works.
 */
function normalizeMarkerName(name) {
    return name
        .trim()
        .replace(/\s+/g, " ")
        .replace(/[()]/g, (m) => m); // keep parens as-is for matching
}
/**
 * Attempts to find the reference data for a given marker name.
 */
function findBiomarkerReference(name) {
    const lower = name.toLowerCase().trim();
    for (const category of constants_1.BIOMARKER_CATEGORIES) {
        for (const marker of category.markers) {
            if (marker.name.toLowerCase() === lower) {
                return marker;
            }
        }
    }
    // Fuzzy fallback: check if the name is contained in any marker name
    for (const category of constants_1.BIOMARKER_CATEGORIES) {
        for (const marker of category.markers) {
            if (marker.name.toLowerCase().includes(lower) ||
                lower.includes(marker.name.toLowerCase())) {
                return marker;
            }
        }
    }
    return undefined;
}
function parseNumericString(s) {
    const cleaned = s.replace(/[<>]/g, "").trim();
    const num = Number(cleaned);
    return isNaN(num) ? null : num;
}
function isMarkerObject(v) {
    return typeof v === "object" && v !== null && "value" in v;
}
//# sourceMappingURL=normalize.js.map