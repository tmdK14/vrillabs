import { z } from "zod";
declare const CategoryGradeSchema: z.ZodObject<{
    name: z.ZodString;
    grade: z.ZodEnum<["A", "B", "C", "D", "F"]>;
}, "strip", z.ZodTypeAny, {
    name: string;
    grade: "A" | "B" | "C" | "D" | "F";
}, {
    name: string;
    grade: "A" | "B" | "C" | "D" | "F";
}>;
declare const HealthReportSchema: z.ZodObject<{
    score: z.ZodNumber;
    scoreLabel: z.ZodString;
    biologicalAge: z.ZodObject<{
        estimate: z.ZodNullable<z.ZodNumber>;
        comparison: z.ZodNullable<z.ZodString>;
    }, "strip", z.ZodTypeAny, {
        estimate: number | null;
        comparison: string | null;
    }, {
        estimate: number | null;
        comparison: string | null;
    }>;
    biomarkerSummary: z.ZodObject<{
        optimal: z.ZodNumber;
        inRange: z.ZodNumber;
        outOfRange: z.ZodNumber;
    }, "strip", z.ZodTypeAny, {
        optimal: number;
        inRange: number;
        outOfRange: number;
    }, {
        optimal: number;
        inRange: number;
        outOfRange: number;
    }>;
    categoryGrades: z.ZodArray<z.ZodObject<{
        name: z.ZodString;
        grade: z.ZodEnum<["A", "B", "C", "D", "F"]>;
    }, "strip", z.ZodTypeAny, {
        name: string;
        grade: "A" | "B" | "C" | "D" | "F";
    }, {
        name: string;
        grade: "A" | "B" | "C" | "D" | "F";
    }>, "many">;
}, "strip", z.ZodTypeAny, {
    score: number;
    scoreLabel: string;
    biologicalAge: {
        estimate: number | null;
        comparison: string | null;
    };
    biomarkerSummary: {
        optimal: number;
        inRange: number;
        outOfRange: number;
    };
    categoryGrades: {
        name: string;
        grade: "A" | "B" | "C" | "D" | "F";
    }[];
}, {
    score: number;
    scoreLabel: string;
    biologicalAge: {
        estimate: number | null;
        comparison: string | null;
    };
    biomarkerSummary: {
        optimal: number;
        inRange: number;
        outOfRange: number;
    };
    categoryGrades: {
        name: string;
        grade: "A" | "B" | "C" | "D" | "F";
    }[];
}>;
declare const IssueMarkerSchema: z.ZodObject<{
    name: z.ZodString;
    status: z.ZodEnum<["optimal", "normal", "out_of_range"]>;
    value: z.ZodString;
}, "strip", z.ZodTypeAny, {
    name: string;
    status: "optimal" | "normal" | "out_of_range";
    value: string;
}, {
    name: string;
    status: "optimal" | "normal" | "out_of_range";
    value: string;
}>;
declare const RecommendedActionSchema: z.ZodObject<{
    label: z.ZodString;
    detail: z.ZodString;
}, "strip", z.ZodTypeAny, {
    label: string;
    detail: string;
}, {
    label: string;
    detail: string;
}>;
declare const MonitoredIssueSchema: z.ZodObject<{
    title: z.ZodString;
    priority: z.ZodEnum<["high", "medium", "low"]>;
    summary: z.ZodString;
    markers: z.ZodArray<z.ZodObject<{
        name: z.ZodString;
        status: z.ZodEnum<["optimal", "normal", "out_of_range"]>;
        value: z.ZodString;
    }, "strip", z.ZodTypeAny, {
        name: string;
        status: "optimal" | "normal" | "out_of_range";
        value: string;
    }, {
        name: string;
        status: "optimal" | "normal" | "out_of_range";
        value: string;
    }>, "many">;
    whatThisMeans: z.ZodString;
    potentialCauses: z.ZodString;
    recommendedActions: z.ZodArray<z.ZodObject<{
        label: z.ZodString;
        detail: z.ZodString;
    }, "strip", z.ZodTypeAny, {
        label: string;
        detail: string;
    }, {
        label: string;
        detail: string;
    }>, "many">;
}, "strip", z.ZodTypeAny, {
    title: string;
    priority: "high" | "medium" | "low";
    summary: string;
    markers: {
        name: string;
        status: "optimal" | "normal" | "out_of_range";
        value: string;
    }[];
    whatThisMeans: string;
    potentialCauses: string;
    recommendedActions: {
        label: string;
        detail: string;
    }[];
}, {
    title: string;
    priority: "high" | "medium" | "low";
    summary: string;
    markers: {
        name: string;
        status: "optimal" | "normal" | "out_of_range";
        value: string;
    }[];
    whatThisMeans: string;
    potentialCauses: string;
    recommendedActions: {
        label: string;
        detail: string;
    }[];
}>;
declare const NutritionRecommendationSchema: z.ZodObject<{
    title: z.ZodString;
    whatItLooksLike: z.ZodString;
    whyAdoptThis: z.ZodString;
    examples: z.ZodArray<z.ZodString, "many">;
}, "strip", z.ZodTypeAny, {
    title: string;
    whatItLooksLike: string;
    whyAdoptThis: string;
    examples: string[];
}, {
    title: string;
    whatItLooksLike: string;
    whyAdoptThis: string;
    examples: string[];
}>;
declare const SupplementSchema: z.ZodObject<{
    name: z.ZodString;
    whatItIs: z.ZodString;
    whyItMatters: z.ZodString;
    howToTakeIt: z.ZodString;
}, "strip", z.ZodTypeAny, {
    name: string;
    whatItIs: string;
    whyItMatters: string;
    howToTakeIt: string;
}, {
    name: string;
    whatItIs: string;
    whyItMatters: string;
    howToTakeIt: string;
}>;
declare const PeptideProtocolSchema: z.ZodObject<{
    name: z.ZodString;
    whatItIs: z.ZodString;
    whyItMatters: z.ZodString;
    howToUseIt: z.ZodString;
    monitoring: z.ZodString;
}, "strip", z.ZodTypeAny, {
    name: string;
    whatItIs: string;
    whyItMatters: string;
    howToUseIt: string;
    monitoring: string;
}, {
    name: string;
    whatItIs: string;
    whyItMatters: string;
    howToUseIt: string;
    monitoring: string;
}>;
declare const DiagnosticTestSchema: z.ZodObject<{
    name: z.ZodString;
    whatItIs: z.ZodString;
    whyTestIt: z.ZodString;
}, "strip", z.ZodTypeAny, {
    name: string;
    whatItIs: string;
    whyTestIt: string;
}, {
    name: string;
    whatItIs: string;
    whyTestIt: string;
}>;
declare const ProtocolSchema: z.ZodObject<{
    lifestyle: z.ZodObject<{
        sleep: z.ZodArray<z.ZodString, "many">;
        exercise: z.ZodArray<z.ZodString, "many">;
        stress: z.ZodArray<z.ZodString, "many">;
        environment: z.ZodArray<z.ZodString, "many">;
    }, "strip", z.ZodTypeAny, {
        sleep: string[];
        exercise: string[];
        stress: string[];
        environment: string[];
    }, {
        sleep: string[];
        exercise: string[];
        stress: string[];
        environment: string[];
    }>;
    nutrition: z.ZodArray<z.ZodObject<{
        title: z.ZodString;
        whatItLooksLike: z.ZodString;
        whyAdoptThis: z.ZodString;
        examples: z.ZodArray<z.ZodString, "many">;
    }, "strip", z.ZodTypeAny, {
        title: string;
        whatItLooksLike: string;
        whyAdoptThis: string;
        examples: string[];
    }, {
        title: string;
        whatItLooksLike: string;
        whyAdoptThis: string;
        examples: string[];
    }>, "many">;
    peptides: z.ZodArray<z.ZodObject<{
        name: z.ZodString;
        whatItIs: z.ZodString;
        whyItMatters: z.ZodString;
        howToUseIt: z.ZodString;
        monitoring: z.ZodString;
    }, "strip", z.ZodTypeAny, {
        name: string;
        whatItIs: string;
        whyItMatters: string;
        howToUseIt: string;
        monitoring: string;
    }, {
        name: string;
        whatItIs: string;
        whyItMatters: string;
        howToUseIt: string;
        monitoring: string;
    }>, "many">;
    supplements: z.ZodArray<z.ZodObject<{
        name: z.ZodString;
        whatItIs: z.ZodString;
        whyItMatters: z.ZodString;
        howToTakeIt: z.ZodString;
    }, "strip", z.ZodTypeAny, {
        name: string;
        whatItIs: string;
        whyItMatters: string;
        howToTakeIt: string;
    }, {
        name: string;
        whatItIs: string;
        whyItMatters: string;
        howToTakeIt: string;
    }>, "many">;
    diagnosticTests: z.ZodArray<z.ZodObject<{
        name: z.ZodString;
        whatItIs: z.ZodString;
        whyTestIt: z.ZodString;
    }, "strip", z.ZodTypeAny, {
        name: string;
        whatItIs: string;
        whyTestIt: string;
    }, {
        name: string;
        whatItIs: string;
        whyTestIt: string;
    }>, "many">;
}, "strip", z.ZodTypeAny, {
    lifestyle: {
        sleep: string[];
        exercise: string[];
        stress: string[];
        environment: string[];
    };
    nutrition: {
        title: string;
        whatItLooksLike: string;
        whyAdoptThis: string;
        examples: string[];
    }[];
    peptides: {
        name: string;
        whatItIs: string;
        whyItMatters: string;
        howToUseIt: string;
        monitoring: string;
    }[];
    supplements: {
        name: string;
        whatItIs: string;
        whyItMatters: string;
        howToTakeIt: string;
    }[];
    diagnosticTests: {
        name: string;
        whatItIs: string;
        whyTestIt: string;
    }[];
}, {
    lifestyle: {
        sleep: string[];
        exercise: string[];
        stress: string[];
        environment: string[];
    };
    nutrition: {
        title: string;
        whatItLooksLike: string;
        whyAdoptThis: string;
        examples: string[];
    }[];
    peptides: {
        name: string;
        whatItIs: string;
        whyItMatters: string;
        howToUseIt: string;
        monitoring: string;
    }[];
    supplements: {
        name: string;
        whatItIs: string;
        whyItMatters: string;
        howToTakeIt: string;
    }[];
    diagnosticTests: {
        name: string;
        whatItIs: string;
        whyTestIt: string;
    }[];
}>;
export declare const AnalysisResultSchema: z.ZodObject<{
    healthReport: z.ZodObject<{
        score: z.ZodNumber;
        scoreLabel: z.ZodString;
        biologicalAge: z.ZodObject<{
            estimate: z.ZodNullable<z.ZodNumber>;
            comparison: z.ZodNullable<z.ZodString>;
        }, "strip", z.ZodTypeAny, {
            estimate: number | null;
            comparison: string | null;
        }, {
            estimate: number | null;
            comparison: string | null;
        }>;
        biomarkerSummary: z.ZodObject<{
            optimal: z.ZodNumber;
            inRange: z.ZodNumber;
            outOfRange: z.ZodNumber;
        }, "strip", z.ZodTypeAny, {
            optimal: number;
            inRange: number;
            outOfRange: number;
        }, {
            optimal: number;
            inRange: number;
            outOfRange: number;
        }>;
        categoryGrades: z.ZodArray<z.ZodObject<{
            name: z.ZodString;
            grade: z.ZodEnum<["A", "B", "C", "D", "F"]>;
        }, "strip", z.ZodTypeAny, {
            name: string;
            grade: "A" | "B" | "C" | "D" | "F";
        }, {
            name: string;
            grade: "A" | "B" | "C" | "D" | "F";
        }>, "many">;
    }, "strip", z.ZodTypeAny, {
        score: number;
        scoreLabel: string;
        biologicalAge: {
            estimate: number | null;
            comparison: string | null;
        };
        biomarkerSummary: {
            optimal: number;
            inRange: number;
            outOfRange: number;
        };
        categoryGrades: {
            name: string;
            grade: "A" | "B" | "C" | "D" | "F";
        }[];
    }, {
        score: number;
        scoreLabel: string;
        biologicalAge: {
            estimate: number | null;
            comparison: string | null;
        };
        biomarkerSummary: {
            optimal: number;
            inRange: number;
            outOfRange: number;
        };
        categoryGrades: {
            name: string;
            grade: "A" | "B" | "C" | "D" | "F";
        }[];
    }>;
    monitoredIssues: z.ZodArray<z.ZodObject<{
        title: z.ZodString;
        priority: z.ZodEnum<["high", "medium", "low"]>;
        summary: z.ZodString;
        markers: z.ZodArray<z.ZodObject<{
            name: z.ZodString;
            status: z.ZodEnum<["optimal", "normal", "out_of_range"]>;
            value: z.ZodString;
        }, "strip", z.ZodTypeAny, {
            name: string;
            status: "optimal" | "normal" | "out_of_range";
            value: string;
        }, {
            name: string;
            status: "optimal" | "normal" | "out_of_range";
            value: string;
        }>, "many">;
        whatThisMeans: z.ZodString;
        potentialCauses: z.ZodString;
        recommendedActions: z.ZodArray<z.ZodObject<{
            label: z.ZodString;
            detail: z.ZodString;
        }, "strip", z.ZodTypeAny, {
            label: string;
            detail: string;
        }, {
            label: string;
            detail: string;
        }>, "many">;
    }, "strip", z.ZodTypeAny, {
        title: string;
        priority: "high" | "medium" | "low";
        summary: string;
        markers: {
            name: string;
            status: "optimal" | "normal" | "out_of_range";
            value: string;
        }[];
        whatThisMeans: string;
        potentialCauses: string;
        recommendedActions: {
            label: string;
            detail: string;
        }[];
    }, {
        title: string;
        priority: "high" | "medium" | "low";
        summary: string;
        markers: {
            name: string;
            status: "optimal" | "normal" | "out_of_range";
            value: string;
        }[];
        whatThisMeans: string;
        potentialCauses: string;
        recommendedActions: {
            label: string;
            detail: string;
        }[];
    }>, "many">;
    protocol: z.ZodObject<{
        lifestyle: z.ZodObject<{
            sleep: z.ZodArray<z.ZodString, "many">;
            exercise: z.ZodArray<z.ZodString, "many">;
            stress: z.ZodArray<z.ZodString, "many">;
            environment: z.ZodArray<z.ZodString, "many">;
        }, "strip", z.ZodTypeAny, {
            sleep: string[];
            exercise: string[];
            stress: string[];
            environment: string[];
        }, {
            sleep: string[];
            exercise: string[];
            stress: string[];
            environment: string[];
        }>;
        nutrition: z.ZodArray<z.ZodObject<{
            title: z.ZodString;
            whatItLooksLike: z.ZodString;
            whyAdoptThis: z.ZodString;
            examples: z.ZodArray<z.ZodString, "many">;
        }, "strip", z.ZodTypeAny, {
            title: string;
            whatItLooksLike: string;
            whyAdoptThis: string;
            examples: string[];
        }, {
            title: string;
            whatItLooksLike: string;
            whyAdoptThis: string;
            examples: string[];
        }>, "many">;
        peptides: z.ZodArray<z.ZodObject<{
            name: z.ZodString;
            whatItIs: z.ZodString;
            whyItMatters: z.ZodString;
            howToUseIt: z.ZodString;
            monitoring: z.ZodString;
        }, "strip", z.ZodTypeAny, {
            name: string;
            whatItIs: string;
            whyItMatters: string;
            howToUseIt: string;
            monitoring: string;
        }, {
            name: string;
            whatItIs: string;
            whyItMatters: string;
            howToUseIt: string;
            monitoring: string;
        }>, "many">;
        supplements: z.ZodArray<z.ZodObject<{
            name: z.ZodString;
            whatItIs: z.ZodString;
            whyItMatters: z.ZodString;
            howToTakeIt: z.ZodString;
        }, "strip", z.ZodTypeAny, {
            name: string;
            whatItIs: string;
            whyItMatters: string;
            howToTakeIt: string;
        }, {
            name: string;
            whatItIs: string;
            whyItMatters: string;
            howToTakeIt: string;
        }>, "many">;
        diagnosticTests: z.ZodArray<z.ZodObject<{
            name: z.ZodString;
            whatItIs: z.ZodString;
            whyTestIt: z.ZodString;
        }, "strip", z.ZodTypeAny, {
            name: string;
            whatItIs: string;
            whyTestIt: string;
        }, {
            name: string;
            whatItIs: string;
            whyTestIt: string;
        }>, "many">;
    }, "strip", z.ZodTypeAny, {
        lifestyle: {
            sleep: string[];
            exercise: string[];
            stress: string[];
            environment: string[];
        };
        nutrition: {
            title: string;
            whatItLooksLike: string;
            whyAdoptThis: string;
            examples: string[];
        }[];
        peptides: {
            name: string;
            whatItIs: string;
            whyItMatters: string;
            howToUseIt: string;
            monitoring: string;
        }[];
        supplements: {
            name: string;
            whatItIs: string;
            whyItMatters: string;
            howToTakeIt: string;
        }[];
        diagnosticTests: {
            name: string;
            whatItIs: string;
            whyTestIt: string;
        }[];
    }, {
        lifestyle: {
            sleep: string[];
            exercise: string[];
            stress: string[];
            environment: string[];
        };
        nutrition: {
            title: string;
            whatItLooksLike: string;
            whyAdoptThis: string;
            examples: string[];
        }[];
        peptides: {
            name: string;
            whatItIs: string;
            whyItMatters: string;
            howToUseIt: string;
            monitoring: string;
        }[];
        supplements: {
            name: string;
            whatItIs: string;
            whyItMatters: string;
            howToTakeIt: string;
        }[];
        diagnosticTests: {
            name: string;
            whatItIs: string;
            whyTestIt: string;
        }[];
    }>;
    disclaimer: z.ZodString;
}, "strip", z.ZodTypeAny, {
    healthReport: {
        score: number;
        scoreLabel: string;
        biologicalAge: {
            estimate: number | null;
            comparison: string | null;
        };
        biomarkerSummary: {
            optimal: number;
            inRange: number;
            outOfRange: number;
        };
        categoryGrades: {
            name: string;
            grade: "A" | "B" | "C" | "D" | "F";
        }[];
    };
    monitoredIssues: {
        title: string;
        priority: "high" | "medium" | "low";
        summary: string;
        markers: {
            name: string;
            status: "optimal" | "normal" | "out_of_range";
            value: string;
        }[];
        whatThisMeans: string;
        potentialCauses: string;
        recommendedActions: {
            label: string;
            detail: string;
        }[];
    }[];
    protocol: {
        lifestyle: {
            sleep: string[];
            exercise: string[];
            stress: string[];
            environment: string[];
        };
        nutrition: {
            title: string;
            whatItLooksLike: string;
            whyAdoptThis: string;
            examples: string[];
        }[];
        peptides: {
            name: string;
            whatItIs: string;
            whyItMatters: string;
            howToUseIt: string;
            monitoring: string;
        }[];
        supplements: {
            name: string;
            whatItIs: string;
            whyItMatters: string;
            howToTakeIt: string;
        }[];
        diagnosticTests: {
            name: string;
            whatItIs: string;
            whyTestIt: string;
        }[];
    };
    disclaimer: string;
}, {
    healthReport: {
        score: number;
        scoreLabel: string;
        biologicalAge: {
            estimate: number | null;
            comparison: string | null;
        };
        biomarkerSummary: {
            optimal: number;
            inRange: number;
            outOfRange: number;
        };
        categoryGrades: {
            name: string;
            grade: "A" | "B" | "C" | "D" | "F";
        }[];
    };
    monitoredIssues: {
        title: string;
        priority: "high" | "medium" | "low";
        summary: string;
        markers: {
            name: string;
            status: "optimal" | "normal" | "out_of_range";
            value: string;
        }[];
        whatThisMeans: string;
        potentialCauses: string;
        recommendedActions: {
            label: string;
            detail: string;
        }[];
    }[];
    protocol: {
        lifestyle: {
            sleep: string[];
            exercise: string[];
            stress: string[];
            environment: string[];
        };
        nutrition: {
            title: string;
            whatItLooksLike: string;
            whyAdoptThis: string;
            examples: string[];
        }[];
        peptides: {
            name: string;
            whatItIs: string;
            whyItMatters: string;
            howToUseIt: string;
            monitoring: string;
        }[];
        supplements: {
            name: string;
            whatItIs: string;
            whyItMatters: string;
            howToTakeIt: string;
        }[];
        diagnosticTests: {
            name: string;
            whatItIs: string;
            whyTestIt: string;
        }[];
    };
    disclaimer: string;
}>;
export type AnalysisResult = z.infer<typeof AnalysisResultSchema>;
export type HealthReport = z.infer<typeof HealthReportSchema>;
export type CategoryGrade = z.infer<typeof CategoryGradeSchema>;
export type MonitoredIssue = z.infer<typeof MonitoredIssueSchema>;
export type IssueMarker = z.infer<typeof IssueMarkerSchema>;
export type RecommendedAction = z.infer<typeof RecommendedActionSchema>;
export type Protocol = z.infer<typeof ProtocolSchema>;
export type NutritionRecommendation = z.infer<typeof NutritionRecommendationSchema>;
export type PeptideProtocol = z.infer<typeof PeptideProtocolSchema>;
export type Supplement = z.infer<typeof SupplementSchema>;
export type DiagnosticTest = z.infer<typeof DiagnosticTestSchema>;
export {};
//# sourceMappingURL=analysis.schema.d.ts.map