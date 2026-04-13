import type { AnalysisResult } from "../schemas/analysis.schema";
export interface PDFOptions {
    patientName?: string;
    date?: string;
    outputPath: string;
}
export declare function generateActionPlanPDF(result: AnalysisResult, opts: PDFOptions): Promise<void>;
//# sourceMappingURL=generate.d.ts.map