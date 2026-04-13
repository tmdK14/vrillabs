"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.AnalysisResultSchema = void 0;
const zod_1 = require("zod");
// ─── Health Report ─────────────────────────────────────────────────────────────
const CategoryGradeSchema = zod_1.z.object({
    name: zod_1.z.string(),
    grade: zod_1.z.enum(["A", "B", "C", "D", "F"]),
});
const HealthReportSchema = zod_1.z.object({
    score: zod_1.z.number().min(0).max(100),
    scoreLabel: zod_1.z.string(),
    biologicalAge: zod_1.z.object({
        estimate: zod_1.z.number().nullable(),
        comparison: zod_1.z.string().nullable(),
    }),
    biomarkerSummary: zod_1.z.object({
        optimal: zod_1.z.number().int().min(0),
        inRange: zod_1.z.number().int().min(0),
        outOfRange: zod_1.z.number().int().min(0),
    }),
    categoryGrades: zod_1.z.array(CategoryGradeSchema),
});
// ─── Monitored Issues ──────────────────────────────────────────────────────────
const IssueMarkerSchema = zod_1.z.object({
    name: zod_1.z.string(),
    status: zod_1.z.enum(["optimal", "normal", "out_of_range"]),
    value: zod_1.z.string(),
});
const RecommendedActionSchema = zod_1.z.object({
    label: zod_1.z.string(),
    detail: zod_1.z.string(),
});
const MonitoredIssueSchema = zod_1.z.object({
    title: zod_1.z.string(),
    priority: zod_1.z.enum(["high", "medium", "low"]),
    summary: zod_1.z.string(),
    markers: zod_1.z.array(IssueMarkerSchema),
    whatThisMeans: zod_1.z.string(),
    potentialCauses: zod_1.z.string(),
    recommendedActions: zod_1.z.array(RecommendedActionSchema),
});
// ─── Protocol ──────────────────────────────────────────────────────────────────
const NutritionRecommendationSchema = zod_1.z.object({
    title: zod_1.z.string(),
    whatItLooksLike: zod_1.z.string(),
    whyAdoptThis: zod_1.z.string(),
    examples: zod_1.z.array(zod_1.z.string()),
});
const SupplementSchema = zod_1.z.object({
    name: zod_1.z.string(),
    whatItIs: zod_1.z.string(),
    whyItMatters: zod_1.z.string(),
    howToTakeIt: zod_1.z.string(),
});
const PeptideProtocolSchema = zod_1.z.object({
    name: zod_1.z.string(),
    whatItIs: zod_1.z.string(),
    whyItMatters: zod_1.z.string(),
    howToUseIt: zod_1.z.string(),
    monitoring: zod_1.z.string(),
});
const DiagnosticTestSchema = zod_1.z.object({
    name: zod_1.z.string(),
    whatItIs: zod_1.z.string(),
    whyTestIt: zod_1.z.string(),
});
const ProtocolSchema = zod_1.z.object({
    lifestyle: zod_1.z.object({
        sleep: zod_1.z.array(zod_1.z.string()),
        exercise: zod_1.z.array(zod_1.z.string()),
        stress: zod_1.z.array(zod_1.z.string()),
        environment: zod_1.z.array(zod_1.z.string()),
    }),
    nutrition: zod_1.z.array(NutritionRecommendationSchema),
    peptides: zod_1.z.array(PeptideProtocolSchema),
    supplements: zod_1.z.array(SupplementSchema),
    diagnosticTests: zod_1.z.array(DiagnosticTestSchema),
});
// ─── Root ──────────────────────────────────────────────────────────────────────
exports.AnalysisResultSchema = zod_1.z.object({
    healthReport: HealthReportSchema,
    monitoredIssues: zod_1.z.array(MonitoredIssueSchema),
    protocol: ProtocolSchema,
    disclaimer: zod_1.z.string(),
});
//# sourceMappingURL=analysis.schema.js.map