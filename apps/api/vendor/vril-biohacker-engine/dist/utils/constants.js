"use strict";
/**
 * Biomarker categories, reference ranges, and optimal ranges
 * for the biohacker analysis engine.
 */
Object.defineProperty(exports, "__esModule", { value: true });
exports.ALL_BIOMARKER_NAMES = exports.BIOMARKER_CATEGORIES = exports.DEFAULT_TEMPERATURE = exports.DEFAULT_MAX_TOKENS = exports.DEFAULT_MODEL = void 0;
exports.DEFAULT_MODEL = "claude-opus-4-5";
exports.DEFAULT_MAX_TOKENS = 10000;
exports.DEFAULT_TEMPERATURE = 0;
exports.BIOMARKER_CATEGORIES = [
    {
        category: "Metabolic Panel",
        markers: [
            { name: "Glucose (Fasting)", unit: "mg/dL", conventionalRange: [65, 99], optimalRange: [72, 85] },
            { name: "HbA1c", unit: "%", conventionalRange: [4.0, 5.6], optimalRange: [4.5, 5.2] },
            { name: "Insulin (Fasting)", unit: "µIU/mL", conventionalRange: [2.6, 24.9], optimalRange: [2.0, 6.0] },
            { name: "HOMA-IR", unit: "index", conventionalRange: [0, 2.5], optimalRange: [0, 1.0] },
            { name: "Uric Acid", unit: "mg/dL", conventionalRange: [3.0, 7.0], optimalRange: [3.5, 5.5] },
        ],
    },
    {
        category: "Lipid Panel",
        markers: [
            { name: "Total Cholesterol", unit: "mg/dL", conventionalRange: [125, 200], optimalRange: [160, 200] },
            { name: "LDL Cholesterol", unit: "mg/dL", conventionalRange: [0, 100], optimalRange: [50, 100] },
            { name: "HDL Cholesterol", unit: "mg/dL", conventionalRange: [40, 100], optimalRange: [55, 90] },
            { name: "Triglycerides", unit: "mg/dL", conventionalRange: [0, 150], optimalRange: [40, 80] },
            { name: "VLDL", unit: "mg/dL", conventionalRange: [5, 40], optimalRange: [5, 20] },
            { name: "Lp(a)", unit: "nmol/L", conventionalRange: [0, 75], optimalRange: [0, 30] },
            { name: "ApoB", unit: "mg/dL", conventionalRange: [40, 125], optimalRange: [40, 70] },
            { name: "sdLDL", unit: "mg/dL", conventionalRange: [0, 40], optimalRange: [0, 20] },
        ],
    },
    {
        category: "Inflammation",
        markers: [
            { name: "hs-CRP", unit: "mg/L", conventionalRange: [0, 3.0], optimalRange: [0, 0.5] },
            { name: "ESR", unit: "mm/hr", conventionalRange: [0, 20], optimalRange: [0, 5] },
            { name: "Homocysteine", unit: "µmol/L", conventionalRange: [4, 15], optimalRange: [5, 8] },
            { name: "Fibrinogen", unit: "mg/dL", conventionalRange: [200, 400], optimalRange: [200, 300] },
            { name: "IL-6", unit: "pg/mL", conventionalRange: [0, 7.0], optimalRange: [0, 1.5] },
            { name: "TNF-alpha", unit: "pg/mL", conventionalRange: [0, 8.1], optimalRange: [0, 2.0] },
            // Peptide safety / tissue repair signal (BPC-157, TB-500 monitoring)
            { name: "Creatine Kinase (CK)", unit: "U/L", conventionalRange: [24, 204], optimalRange: [50, 200] },
        ],
    },
    {
        category: "Thyroid",
        markers: [
            { name: "TSH", unit: "mIU/L", conventionalRange: [0.45, 4.5], optimalRange: [1.0, 2.5] },
            { name: "Free T4", unit: "ng/dL", conventionalRange: [0.82, 1.77], optimalRange: [1.1, 1.5] },
            { name: "Free T3", unit: "pg/mL", conventionalRange: [2.0, 4.4], optimalRange: [3.0, 4.0] },
            { name: "Reverse T3", unit: "ng/dL", conventionalRange: [9.2, 24.1], optimalRange: [9.2, 15.0] },
            { name: "TPO Antibodies", unit: "IU/mL", conventionalRange: [0, 34], optimalRange: [0, 10] },
            { name: "Thyroglobulin Ab", unit: "IU/mL", conventionalRange: [0, 0.9], optimalRange: [0, 0.5] },
        ],
    },
    {
        category: "Hormones (Male)",
        markers: [
            { name: "Total Testosterone", unit: "ng/dL", conventionalRange: [264, 916], optimalRange: [600, 900] },
            { name: "Free Testosterone", unit: "pg/mL", conventionalRange: [6.8, 21.5], optimalRange: [15, 25] },
            { name: "Estradiol (E2)", unit: "pg/mL", conventionalRange: [7.6, 42.6], optimalRange: [20, 35] },
            { name: "SHBG", unit: "nmol/L", conventionalRange: [16.5, 55.9], optimalRange: [25, 45] },
            { name: "DHEA-S", unit: "µg/dL", conventionalRange: [44, 331], optimalRange: [200, 350] },
            { name: "Cortisol (AM)", unit: "µg/dL", conventionalRange: [6.2, 19.4], optimalRange: [10, 15] },
            // GH axis — #1 biohacker proof-of-concept signal for GH peptide protocols
            { name: "IGF-1", unit: "ng/mL", conventionalRange: [98, 282], optimalRange: [150, 250] },
            { name: "GH Serum", unit: "ng/mL", conventionalRange: [0, 10], optimalRange: [0.1, 3.0] },
            { name: "Prolactin", unit: "ng/mL", conventionalRange: [4.0, 15.2], optimalRange: [4.0, 10.0] },
            { name: "LH", unit: "mIU/mL", conventionalRange: [1.7, 8.6], optimalRange: [3.0, 7.0] },
            { name: "FSH", unit: "mIU/mL", conventionalRange: [1.5, 12.4], optimalRange: [2.0, 8.0] },
        ],
    },
    {
        category: "Hormones (Female)",
        markers: [
            { name: "Total Testosterone", unit: "ng/dL", conventionalRange: [8, 48], optimalRange: [20, 45] },
            { name: "Free Testosterone", unit: "pg/mL", conventionalRange: [0.3, 1.9], optimalRange: [1.0, 2.5] },
            { name: "Estradiol (E2)", unit: "pg/mL", conventionalRange: [12.4, 233], optimalRange: [50, 200] },
            { name: "Progesterone", unit: "ng/mL", conventionalRange: [0.1, 25], optimalRange: [5, 20] },
            { name: "SHBG", unit: "nmol/L", conventionalRange: [24.6, 122], optimalRange: [40, 80] },
            { name: "DHEA-S", unit: "µg/dL", conventionalRange: [35, 430], optimalRange: [150, 300] },
            { name: "Cortisol (AM)", unit: "µg/dL", conventionalRange: [6.2, 19.4], optimalRange: [10, 15] },
        ],
    },
    {
        category: "Liver & Kidney",
        markers: [
            { name: "ALT", unit: "U/L", conventionalRange: [7, 56], optimalRange: [10, 25] },
            { name: "AST", unit: "U/L", conventionalRange: [10, 40], optimalRange: [10, 25] },
            { name: "GGT", unit: "U/L", conventionalRange: [0, 65], optimalRange: [10, 25] },
            { name: "Alkaline Phosphatase", unit: "U/L", conventionalRange: [44, 147], optimalRange: [50, 90] },
            { name: "Bilirubin (Total)", unit: "mg/dL", conventionalRange: [0.1, 1.2], optimalRange: [0.3, 1.0] },
            { name: "Albumin", unit: "g/dL", conventionalRange: [3.5, 5.5], optimalRange: [4.2, 5.0] },
            { name: "BUN", unit: "mg/dL", conventionalRange: [6, 20], optimalRange: [10, 16] },
            { name: "Creatinine", unit: "mg/dL", conventionalRange: [0.7, 1.3], optimalRange: [0.8, 1.1] },
            { name: "eGFR", unit: "mL/min", conventionalRange: [60, 120], optimalRange: [90, 120] },
            { name: "Cystatin C", unit: "mg/L", conventionalRange: [0.53, 0.95], optimalRange: [0.53, 0.80] },
        ],
    },
    {
        category: "Hematology",
        markers: [
            { name: "WBC", unit: "×10³/µL", conventionalRange: [4.5, 11.0], optimalRange: [5.0, 7.5] },
            { name: "RBC", unit: "×10⁶/µL", conventionalRange: [4.35, 5.65], optimalRange: [4.5, 5.2] },
            { name: "Hemoglobin", unit: "g/dL", conventionalRange: [13.5, 17.5], optimalRange: [14.0, 16.0] },
            { name: "Hematocrit", unit: "%", conventionalRange: [38.3, 48.6], optimalRange: [40, 46] },
            { name: "MCV", unit: "fL", conventionalRange: [80, 100], optimalRange: [85, 95] },
            { name: "Platelets", unit: "×10³/µL", conventionalRange: [150, 400], optimalRange: [200, 300] },
            { name: "Ferritin", unit: "ng/mL", conventionalRange: [12, 300], optimalRange: [35, 150] },
            { name: "Iron", unit: "µg/dL", conventionalRange: [60, 170], optimalRange: [80, 130] },
            { name: "TIBC", unit: "µg/dL", conventionalRange: [250, 370], optimalRange: [270, 340] },
            { name: "Transferrin Saturation", unit: "%", conventionalRange: [15, 55], optimalRange: [25, 40] },
        ],
    },
    {
        category: "Vitamins & Minerals",
        markers: [
            { name: "Vitamin D (25-OH)", unit: "ng/mL", conventionalRange: [30, 100], optimalRange: [40, 60] },
            { name: "Vitamin B12", unit: "pg/mL", conventionalRange: [200, 900], optimalRange: [500, 900] },
            { name: "Folate", unit: "ng/mL", conventionalRange: [2.7, 17.0], optimalRange: [10, 20] },
            { name: "Magnesium (RBC)", unit: "mg/dL", conventionalRange: [4.2, 6.8], optimalRange: [5.5, 6.5] },
            { name: "Zinc", unit: "µg/dL", conventionalRange: [60, 120], optimalRange: [80, 110] },
            { name: "Selenium", unit: "µg/L", conventionalRange: [70, 150], optimalRange: [100, 140] },
            { name: "Omega-3 Index", unit: "%", conventionalRange: [4, 12], optimalRange: [8, 12] },
        ],
    },
    {
        category: "Cardiac",
        markers: [
            { name: "NT-proBNP", unit: "pg/mL", conventionalRange: [0, 125], optimalRange: [0, 50] },
            { name: "Troponin I", unit: "ng/mL", conventionalRange: [0, 0.04], optimalRange: [0, 0.01] },
            { name: "Coronary Calcium Score", unit: "AU", conventionalRange: [0, 100], optimalRange: [0, 0] },
            // Angiogenesis signal — BPC-157 and TB-500 promote VEGF; CONTRAINDICATED to monitor if any cancer history
            { name: "VEGF", unit: "pg/mL", conventionalRange: [31, 86], optimalRange: [31, 86] },
        ],
    },
    {
        category: "Oxidative Stress & Longevity",
        markers: [
            { name: "GlycanAge", unit: "years", conventionalRange: [0, 100], optimalRange: [0, 0] },
            { name: "8-OHdG", unit: "ng/mg creatinine", conventionalRange: [0, 20], optimalRange: [0, 5] },
            { name: "Glutathione (RBC)", unit: "µmol/L", conventionalRange: [600, 1200], optimalRange: [800, 1200] },
            { name: "CoQ10", unit: "µg/mL", conventionalRange: [0.5, 1.7], optimalRange: [1.0, 2.5] },
            // NAD+ via Jinfiniti intracellular test — NMN/NR supplementation only confirmed working if this rises
            { name: "NAD+", unit: "µM", conventionalRange: [10, 40], optimalRange: [25, 50] },
            // GLP-1 users track leptin — leptin resistance drives rebound weight gain post-GLP-1
            { name: "Leptin", unit: "ng/mL", conventionalRange: [0.5, 12.9], optimalRange: [1.0, 6.0] },
        ],
    },
];
exports.ALL_BIOMARKER_NAMES = exports.BIOMARKER_CATEGORIES.flatMap((cat) => cat.markers.map((m) => m.name));
//# sourceMappingURL=constants.js.map