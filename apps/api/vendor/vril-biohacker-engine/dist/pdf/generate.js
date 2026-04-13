"use strict";
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __importStar = (this && this.__importStar) || (function () {
    var ownKeys = function(o) {
        ownKeys = Object.getOwnPropertyNames || function (o) {
            var ar = [];
            for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) ar[ar.length] = k;
            return ar;
        };
        return ownKeys(o);
    };
    return function (mod) {
        if (mod && mod.__esModule) return mod;
        var result = {};
        if (mod != null) for (var k = ownKeys(mod), i = 0; i < k.length; i++) if (k[i] !== "default") __createBinding(result, mod, k[i]);
        __setModuleDefault(result, mod);
        return result;
    };
})();
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.generateActionPlanPDF = generateActionPlanPDF;
const pdfkit_1 = __importDefault(require("pdfkit"));
const fs = __importStar(require("fs"));
// ─── Design tokens — VRIL Labs aesthetic ──────────────────────────────────────
const C = {
    bg: "#000000",
    surface: "#0F0F0F",
    border: "#2A2A2A",
    white: "#FFFFFF",
    gray: "#888888",
    muted: "#444444",
    optimal: "#22C55E",
    inRange: "#CA8A04",
    outOfRange: "#EF4444",
};
const PW = 595.28;
const PH = 841.89;
const ML = 50;
const CW = PW - ML * 2;
const BODY_BOTTOM = PH - ML - 28; // safe bottom for content (above footer)
function generateActionPlanPDF(result, opts) {
    return new Promise((resolve, reject) => {
        const name = opts.patientName ?? "Your";
        const date = opts.date ??
            new Date().toLocaleDateString("en-US", {
                year: "numeric",
                month: "short",
                day: "numeric",
            });
        const doc = new pdfkit_1.default({
            size: "A4",
            margins: { top: ML, bottom: ML, left: ML, right: ML },
            info: { Title: `${name}'s Action Plan`, Author: "VRIL Labs" },
        });
        // ── Black background on EVERY page, including PDFKit auto-pagination pages ──
        const healthSection = {
            num: "01",
            title: "Health Report",
            footerLabel: "01  ·  HEALTH REPORT",
        };
        const issuesSection = {
            num: "02",
            title: "Monitored Issues",
            footerLabel: "02  ·  MONITORED ISSUES",
        };
        const protocolSection = {
            num: "03",
            title: "Protocol",
            footerLabel: "03  ·  PROTOCOL",
        };
        const nextStepsSection = {
            num: "04",
            title: "Next Steps",
            footerLabel: "04  ·  NEXT STEPS",
        };
        let activeSection = null;
        const openSection = (section) => {
            activeSection = section;
            doc.addPage();
            return doc.y;
        };
        const nextSectionPage = () => {
            doc.addPage();
            return doc.y;
        };
        doc.on("pageAdded", () => {
            pageBg(doc);
            if (activeSection) {
                const contentY = renderSectionChrome(doc, activeSection);
                doc.x = ML;
                doc.y = contentY;
            }
        });
        const stream = fs.createWriteStream(opts.outputPath);
        doc.pipe(stream);
        stream.on("error", reject);
        stream.on("finish", resolve);
        // ── Cover ─────────────────────────────────────────────────────────────────
        // First page is created before the event listener is attached, so set bg explicitly.
        pageBg(doc);
        doc
            .font("Helvetica-Bold")
            .fontSize(9)
            .fillColor(C.muted)
            .text("VRIL LABS", ML, ML, { characterSpacing: 3 });
        doc
            .font("Helvetica")
            .fontSize(8)
            .fillColor(C.muted)
            .text("AUTONOMOUS HEALTH INTELLIGENCE", ML, 300, { characterSpacing: 2.5 });
        doc
            .font("Helvetica-Bold")
            .fontSize(48)
            .fillColor(C.white)
            .text(name.toUpperCase(), ML, 318, { width: CW, characterSpacing: 1 });
        doc
            .font("Helvetica-Bold")
            .fontSize(24)
            .fillColor(C.gray)
            .text("ACTION PLAN", ML, 382, { characterSpacing: 2 });
        doc
            .font("Helvetica")
            .fontSize(10)
            .fillColor(C.muted)
            .text(date, ML, 422);
        hairline(doc, 450);
        const sections = [
            ["01", "HEALTH REPORT", "Score, biological age, and biomarker category grades"],
            ["02", "MONITORED ISSUES", "Key findings with root cause analysis and action steps"],
            ["03", "PROTOCOL", "Lifestyle, nutrition, peptides, supplementation, and diagnostics"],
            ["04", "NEXT STEPS", "Follow-up schedule and your active stack"],
        ];
        let y = 474;
        for (const [num, title, desc] of sections) {
            doc
                .font("Helvetica")
                .fontSize(8)
                .fillColor(C.muted)
                .text(num, ML, y, { characterSpacing: 1 });
            doc
                .font("Helvetica-Bold")
                .fontSize(12)
                .fillColor(C.white)
                .text(title, ML + 28, y - 1, { characterSpacing: 0.5 });
            doc
                .font("Helvetica")
                .fontSize(9)
                .fillColor(C.gray)
                .text(desc, ML + 28, y + 16, { width: CW - 28 });
            y += 54;
        }
        pageFooter(doc, "VRIL LABS  ·  AUTONOMOUS HEALTH INTELLIGENCE");
        // ── Health Report ─────────────────────────────────────────────────────────
        y = openSection(healthSection);
        const hr = result.healthReport;
        const cardW = (CW - 12) / 2;
        // Pre-calculate card heights so text never overflows the card boundary
        doc.font("Helvetica").fontSize(9);
        const scoreLabelH = doc.heightOfString(hr.scoreLabel, { width: cardW - 32 });
        const bioCompH = hr.biologicalAge.comparison
            ? doc.heightOfString(hr.biologicalAge.comparison, { width: cardW - 32 })
            : 0;
        // 33 top to number baseline + ~52 for 44pt number + 8 gap + label + 14 bottom pad
        const scoreCardH = Math.max(100, 33 + 52 + 8 + scoreLabelH + 14);
        const bioCardH = Math.max(100, 33 + 52 + 8 + bioCompH + 14);
        const rowCardH = Math.max(scoreCardH, bioCardH);
        // Score card
        darkCard(doc, ML, y, cardW, rowCardH);
        doc
            .font("Helvetica")
            .fontSize(8)
            .fillColor(C.muted)
            .text("HEALTH SCORE", ML + 16, y + 16, { characterSpacing: 1.5 });
        doc
            .font("Helvetica-Bold")
            .fontSize(44)
            .fillColor(C.white)
            .text(String(hr.score), ML + 16, y + 33);
        doc
            .font("Helvetica")
            .fontSize(9)
            .fillColor(C.gray)
            .text(hr.scoreLabel, ML + 16, y + rowCardH - scoreLabelH - 14, { width: cardW - 32 });
        // Biological age card
        const bx = ML + cardW + 12;
        darkCard(doc, bx, y, cardW, rowCardH);
        doc
            .font("Helvetica")
            .fontSize(8)
            .fillColor(C.muted)
            .text("BIOLOGICAL AGE", bx + 16, y + 16, { characterSpacing: 1.5 });
        const bioAge = hr.biologicalAge.estimate != null ? String(hr.biologicalAge.estimate) : "N/A";
        doc
            .font("Helvetica-Bold")
            .fontSize(44)
            .fillColor(C.white)
            .text(bioAge, bx + 16, y + 33);
        if (hr.biologicalAge.comparison) {
            doc
                .font("Helvetica")
                .fontSize(9)
                .fillColor(C.gray)
                .text(hr.biologicalAge.comparison, bx + 16, y + rowCardH - bioCompH - 14, { width: cardW - 32 });
        }
        y += rowCardH + 14;
        // Biomarker summary card
        darkCard(doc, ML, y, CW, 68);
        const bms = hr.biomarkerSummary;
        const total = Math.max(bms.optimal + bms.inRange + bms.outOfRange, 1);
        const col3 = CW / 3;
        const statItems = [
            [bms.optimal, C.optimal, "OPTIMAL", ML],
            [bms.inRange, C.inRange, "IN RANGE", ML + col3],
            [bms.outOfRange, C.outOfRange, "OUT OF RANGE", ML + col3 * 2],
        ];
        for (const [count, color, label, x] of statItems) {
            doc.circle(x + 16, y + 27, 5).fill(color);
            doc
                .font("Helvetica-Bold")
                .fontSize(22)
                .fillColor(C.white)
                .text(String(count), x + 30, y + 15);
            doc
                .font("Helvetica")
                .fontSize(8)
                .fillColor(C.muted)
                .text(label, x + 30, y + 41, { characterSpacing: 1 });
        }
        // Status strip
        const barY = y + 71;
        const optW = (bms.optimal / total) * CW;
        const inW = (bms.inRange / total) * CW;
        const outW = (bms.outOfRange / total) * CW;
        if (optW > 0)
            doc.rect(ML, barY, optW, 3).fill(C.optimal);
        if (inW > 0)
            doc.rect(ML + optW, barY, inW, 3).fill(C.inRange);
        if (outW > 0)
            doc.rect(ML + optW + inW, barY, outW, 3).fill(C.outOfRange);
        y += 90;
        hairline(doc, y);
        y += 22;
        // Category grades
        const drawCategoryGradesHeading = (startY) => {
            doc
                .font("Helvetica")
                .fontSize(8)
                .fillColor(C.muted)
                .text("CATEGORY GRADES", ML, startY, { characterSpacing: 1.5 });
            return startY + 24;
        };
        y = guardSpace(doc, 50, y, nextSectionPage);
        y = drawCategoryGradesHeading(y);
        const grades = hr.categoryGrades;
        const gColW = CW / 2;
        let gradeY = y;
        let gradeCol = 0;
        for (const g of grades) {
            if (gradeY + 26 > BODY_BOTTOM) {
                gradeY = drawCategoryGradesHeading(nextSectionPage());
                gradeCol = 0;
            }
            const gx = ML + gradeCol * gColW;
            const gy = gradeY;
            const gc = g.grade === "A" ? C.optimal
                : g.grade === "B" ? C.inRange
                    : g.grade === "C" ? C.gray
                        : C.outOfRange;
            doc.save();
            doc.rect(gx, gy, 26, 26).strokeColor(gc).lineWidth(0.75).stroke();
            doc.restore();
            doc
                .font("Helvetica-Bold")
                .fontSize(12)
                .fillColor(gc)
                .text(g.grade, gx, gy + 7, { width: 26, align: "center" });
            doc
                .font("Helvetica")
                .fontSize(10)
                .fillColor(C.white)
                .text(g.name, gx + 34, gy + 8);
            if (gradeCol === 1) {
                gradeCol = 0;
                gradeY += 38;
            }
            else {
                gradeCol = 1;
            }
        }
        pageFooter(doc, "01  ·  HEALTH REPORT");
        // ── Monitored Issues ──────────────────────────────────────────────────────
        y = openSection(issuesSection);
        doc
            .font("Helvetica")
            .fontSize(10)
            .fillColor(C.gray)
            .text(`${result.monitoredIssues.length} issues identified and ranked by priority.`, ML, y, { width: CW });
        y = doc.y + 16;
        hairline(doc, y);
        y += 24;
        for (let idx = 0; idx < result.monitoredIssues.length; idx++) {
            const issue = result.monitoredIssues[idx];
            // Ensure issue number + title don't start too close to the bottom
            y = guardSpace(doc, 100, y, nextSectionPage);
            // Issue number
            doc
                .font("Helvetica")
                .fontSize(8)
                .fillColor(C.muted)
                .text(String(idx + 1).padStart(2, "0"), ML, y, { characterSpacing: 1 });
            y += 16;
            // Title + priority badge
            y = drawIssueTitle(doc, issue.title, issue.priority, y, nextSectionPage);
            // Summary
            y = drawTextFlow(doc, issue.summary, ML, y, CW, { font: "Helvetica", fontSize: 10, fillColor: C.gray, lineGap: 2 }, nextSectionPage) + 18;
            // Marker rows
            for (const marker of issue.markers) {
                y = guardSpace(doc, 36, y, nextSectionPage);
                const mColor = marker.status === "optimal" ? C.optimal
                    : marker.status === "normal" ? C.inRange
                        : C.outOfRange;
                const mLabel = marker.status === "optimal" ? "OPTIMAL"
                    : marker.status === "normal" ? "IN RANGE"
                        : "OUT OF RANGE";
                doc.save();
                doc.rect(ML, y, CW, 32).strokeColor(C.border).lineWidth(0.5).stroke();
                doc.restore();
                doc.circle(ML + 14, y + 16, 4).fill(mColor);
                doc
                    .font("Helvetica")
                    .fontSize(10)
                    .fillColor(C.white)
                    .text(marker.name, ML + 26, y + 10);
                doc
                    .font("Helvetica")
                    .fontSize(8)
                    .fillColor(mColor)
                    .text(mLabel, ML + 252, y + 12, { characterSpacing: 0.8 });
                doc
                    .font("Helvetica")
                    .fontSize(9)
                    .fillColor(C.gray)
                    .text(marker.value, ML + CW - 80, y + 12);
                y += 38;
            }
            y += 10;
            // What this means / Potential causes
            for (const [label, body] of [
                ["WHAT THIS MEANS", issue.whatThisMeans],
                ["POTENTIAL CAUSES", issue.potentialCauses],
            ]) {
                y = drawLabeledTextFlow(doc, label, body, y, {
                    labelX: ML,
                    bodyX: ML,
                    width: CW,
                    labelGap: 14,
                    blockGap: 16,
                    labelStyle: {
                        font: "Helvetica",
                        fontSize: 8,
                        fillColor: C.muted,
                        characterSpacing: 1.2,
                    },
                    bodyStyle: {
                        font: "Helvetica",
                        fontSize: 10,
                        fillColor: C.gray,
                        lineGap: 2,
                    },
                }, nextSectionPage);
            }
            // Recommended actions
            y = guardSpace(doc, 50, y, nextSectionPage);
            doc
                .font("Helvetica")
                .fontSize(8)
                .fillColor(C.muted)
                .text("RECOMMENDED ACTIONS", ML, y, { characterSpacing: 1.2 });
            y += 16;
            for (let ai = 0; ai < issue.recommendedActions.length; ai++) {
                const action = issue.recommendedActions[ai];
                y = drawActionFlow(doc, `${ai + 1}.  ${action.label}`, action.detail, y, nextSectionPage);
            }
            y += 14;
            if (y < BODY_BOTTOM - 2)
                hairline(doc, y);
            y += 24;
        }
        pageFooter(doc, "02  ·  MONITORED ISSUES");
        // ── Protocol ──────────────────────────────────────────────────────────────
        y = openSection(protocolSection);
        doc
            .font("Helvetica")
            .fontSize(10)
            .fillColor(C.gray)
            .text("Your personalized protocol covers lifestyle, nutrition, peptides, supplementation, and diagnostic follow-up. Re-test in 8–12 weeks to measure progress.", ML, y, { width: CW, lineGap: 3 });
        y = doc.y + 32;
        // LIFESTYLE
        y = guardSpace(doc, 60, y, nextSectionPage);
        y = protoSection(doc, "LIFESTYLE", y);
        const lifestyleGroups = [
            ["Sleep", result.protocol.lifestyle.sleep],
            ["Exercise", result.protocol.lifestyle.exercise],
            ["Stress", result.protocol.lifestyle.stress],
            ["Environment", result.protocol.lifestyle.environment],
        ];
        for (const [label, items] of lifestyleGroups) {
            if (items.length === 0)
                continue;
            y = guardSpace(doc, 60, y, nextSectionPage);
            doc
                .font("Helvetica-Bold")
                .fontSize(10)
                .fillColor(C.white)
                .text(label.toUpperCase(), ML, y, { characterSpacing: 0.5 });
            y += 18;
            for (const item of items) {
                doc.font("Helvetica").fontSize(10);
                const itemH = doc.heightOfString("—   " + item, { width: CW - 16, lineGap: 2 });
                y = guardSpace(doc, itemH + 8, y);
                doc
                    .font("Helvetica")
                    .fontSize(10)
                    .fillColor(C.gray)
                    .text("—   " + item, ML + 16, y, { width: CW - 16, lineGap: 2 });
                y = doc.y + 7;
            }
            y += 14;
        }
        // NUTRITION
        y = guardSpace(doc, 60, y, nextSectionPage);
        y = protoSection(doc, "NUTRITION", y);
        for (const n of result.protocol.nutrition) {
            doc.font("Helvetica-Bold").fontSize(11);
            const ntitleH = doc.heightOfString(n.title, { width: CW });
            y = guardSpace(doc, ntitleH + 80, y, nextSectionPage);
            doc
                .font("Helvetica-Bold")
                .fontSize(11)
                .fillColor(C.white)
                .text(n.title, ML, y);
            y = doc.y + 14;
            y = protoBlock(doc, "WHAT IT LOOKS LIKE", n.whatItLooksLike, y, nextSectionPage);
            y = protoBlock(doc, "WHY ADOPT THIS", n.whyAdoptThis, y, nextSectionPage);
            if (n.examples.length > 0) {
                y = guardSpace(doc, 40, y, nextSectionPage);
                doc
                    .font("Helvetica")
                    .fontSize(8)
                    .fillColor(C.muted)
                    .text("EXAMPLES", ML + 16, y, { characterSpacing: 1 });
                y += 14;
                for (const ex of n.examples) {
                    doc.font("Helvetica").fontSize(10);
                    const exH = doc.heightOfString("—   " + ex, { width: CW - 16, lineGap: 2 });
                    y = guardSpace(doc, exH + 8, y);
                    doc
                        .font("Helvetica")
                        .fontSize(10)
                        .fillColor(C.gray)
                        .text("—   " + ex, ML + 16, y, { width: CW - 16 });
                    y = doc.y + 7;
                }
            }
            y += 20;
        }
        // PEPTIDES
        if (result.protocol.peptides.length > 0) {
            y = guardSpace(doc, 60, y, nextSectionPage);
            y = protoSection(doc, "PEPTIDES", y);
            for (const p of result.protocol.peptides) {
                doc.font("Helvetica-Bold").fontSize(11);
                const pnameH = doc.heightOfString(p.name, { width: CW });
                doc.font("Helvetica").fontSize(10);
                const pwiH = doc.heightOfString(p.whatItIs, { width: CW - 16, lineGap: 2 });
                const pwmH = doc.heightOfString(p.whyItMatters, { width: CW - 16, lineGap: 2 });
                const phuH = doc.heightOfString(p.howToUseIt, { width: CW - 16, lineGap: 2 });
                const pmoH = doc.heightOfString(p.monitoring, { width: CW - 16, lineGap: 2 });
                const peptideH = pnameH + 14 +
                    (13 + pwiH + 14) +
                    (13 + pwmH + 14) +
                    (13 + phuH + 14) +
                    (13 + pmoH + 14) +
                    12;
                if (peptideH <= BODY_BOTTOM - y) {
                    y = guardSpace(doc, peptideH, y, nextSectionPage);
                }
                else {
                    y = guardSpace(doc, pnameH + 100, y, nextSectionPage);
                }
                doc
                    .font("Helvetica-Bold")
                    .fontSize(11)
                    .fillColor(C.white)
                    .text(p.name, ML, y);
                y = doc.y + 14;
                y = protoBlock(doc, "WHAT IT IS", p.whatItIs, y, nextSectionPage);
                y = protoBlock(doc, "WHY IT MATTERS", p.whyItMatters, y, nextSectionPage);
                y = protoBlock(doc, "HOW TO USE IT", p.howToUseIt, y, nextSectionPage);
                y = protoBlock(doc, "MONITORING", p.monitoring, y, nextSectionPage);
                y += 12;
            }
        }
        // SUPPLEMENTS
        y = guardSpace(doc, 60, y, nextSectionPage);
        y = protoSection(doc, "SUPPLEMENTS", y);
        for (const s of result.protocol.supplements) {
            // Measure total height of title + all three blocks before breaking
            doc.font("Helvetica-Bold").fontSize(11);
            const snameH = doc.heightOfString(s.name, { width: CW });
            doc.font("Helvetica").fontSize(10);
            const wiH = doc.heightOfString(s.whatItIs, { width: CW - 16, lineGap: 2 });
            const wmH = doc.heightOfString(s.whyItMatters, { width: CW - 16, lineGap: 2 });
            const htH = doc.heightOfString(s.howToTakeIt, { width: CW - 16, lineGap: 2 });
            const suppH = snameH + 14 + (13 + wiH + 14) + (13 + wmH + 14) + (13 + htH + 14) + 12;
            // If entire supplement fits on this page, keep together; otherwise just ensure title fits
            if (suppH <= BODY_BOTTOM - y) {
                y = guardSpace(doc, suppH, y, nextSectionPage);
            }
            else {
                y = guardSpace(doc, snameH + 80, y, nextSectionPage);
            }
            doc
                .font("Helvetica-Bold")
                .fontSize(11)
                .fillColor(C.white)
                .text(s.name, ML, y);
            y = doc.y + 14;
            y = protoBlock(doc, "WHAT IT IS", s.whatItIs, y, nextSectionPage);
            y = protoBlock(doc, "WHY IT MATTERS", s.whyItMatters, y, nextSectionPage);
            y = protoBlock(doc, "HOW TO TAKE IT", s.howToTakeIt, y, nextSectionPage);
            y += 12;
        }
        // DIAGNOSTIC TESTS
        y = guardSpace(doc, 60, y, nextSectionPage);
        y = protoSection(doc, "DIAGNOSTIC TESTS", y);
        for (const t of result.protocol.diagnosticTests) {
            doc.font("Helvetica-Bold").fontSize(11);
            const tnameH = doc.heightOfString(t.name, { width: CW });
            doc.font("Helvetica").fontSize(10);
            const twiH = doc.heightOfString(t.whatItIs, { width: CW - 16, lineGap: 2 });
            const twtH = doc.heightOfString(t.whyTestIt, { width: CW - 16, lineGap: 2 });
            const testH = tnameH + 14 + (13 + twiH + 14) + (13 + twtH + 14) + 12;
            if (testH <= BODY_BOTTOM - y) {
                y = guardSpace(doc, testH, y, nextSectionPage);
            }
            else {
                y = guardSpace(doc, tnameH + 60, y, nextSectionPage);
            }
            doc
                .font("Helvetica-Bold")
                .fontSize(11)
                .fillColor(C.white)
                .text(t.name, ML, y);
            y = doc.y + 14;
            y = protoBlock(doc, "WHAT IT IS", t.whatItIs, y, nextSectionPage);
            y = protoBlock(doc, "WHY TEST IT", t.whyTestIt, y, nextSectionPage);
            y += 12;
        }
        pageFooter(doc, "03  ·  PROTOCOL");
        // ── Next Steps ────────────────────────────────────────────────────────────
        y = openSection(nextStepsSection);
        doc
            .font("Helvetica")
            .fontSize(10)
            .fillColor(C.gray)
            .text("Schedule your follow-up blood panel in 8–12 weeks to measure the impact of your protocol and make data-driven adjustments.", ML, y, { width: CW, lineGap: 3 });
        y = doc.y + 30;
        hairline(doc, y);
        y += 26;
        const drawSupplementStackHeading = (startY) => {
            doc
                .font("Helvetica")
                .fontSize(8)
                .fillColor(C.muted)
                .text("YOUR ACTION STACK", ML, startY, { characterSpacing: 1.5 });
            return startY + 22;
        };
        y = guardSpace(doc, 40, y, nextSectionPage);
        y = drawSupplementStackHeading(y);
        for (const p of result.protocol.peptides) {
            doc.font("Helvetica-Bold").fontSize(10);
            const nameH = doc.heightOfString(p.name, { width: CW - 32 });
            const usageH = doc.heightOfString(p.howToUseIt, { width: CW - 32, lineGap: 2 });
            const cardH = nameH + usageH + 42;
            if (y + cardH > BODY_BOTTOM) {
                y = drawSupplementStackHeading(nextSectionPage());
            }
            doc.save();
            doc.rect(ML, y, CW, cardH).strokeColor(C.border).lineWidth(0.5).stroke();
            doc.restore();
            doc
                .font("Helvetica")
                .fontSize(8)
                .fillColor(C.muted)
                .text("PEPTIDE PROTOCOL", ML + 16, y + 10, { characterSpacing: 1.2 });
            doc
                .font("Helvetica-Bold")
                .fontSize(10)
                .fillColor(C.white)
                .text(p.name, ML + 16, y + 24, { width: CW - 32 });
            doc
                .font("Helvetica")
                .fontSize(9)
                .fillColor(C.muted)
                .text(p.howToUseIt, ML + 16, y + 24 + nameH + 6, { width: CW - 32, lineGap: 2 });
            y += cardH + 7;
        }
        for (const s of result.protocol.supplements) {
            // Dynamic card height — sized to exactly contain name + dosing text
            doc.font("Helvetica-Bold").fontSize(10);
            const nameH = doc.heightOfString(s.name, { width: CW - 32 });
            const doseH = doc.heightOfString(s.howToTakeIt, { width: CW - 32, lineGap: 2 });
            const cardH = nameH + doseH + 42; // section label + top pad + gap + bottom pad
            if (y + cardH > BODY_BOTTOM) {
                y = drawSupplementStackHeading(nextSectionPage());
            }
            doc.save();
            doc.rect(ML, y, CW, cardH).strokeColor(C.border).lineWidth(0.5).stroke();
            doc.restore();
            doc
                .font("Helvetica")
                .fontSize(8)
                .fillColor(C.muted)
                .text("SUPPLEMENT", ML + 16, y + 10, { characterSpacing: 1.2 });
            doc
                .font("Helvetica-Bold")
                .fontSize(10)
                .fillColor(C.white)
                .text(s.name, ML + 16, y + 24, { width: CW - 32 });
            doc
                .font("Helvetica")
                .fontSize(9)
                .fillColor(C.muted)
                .text(s.howToTakeIt, ML + 16, y + 24 + nameH + 6, { width: CW - 32, lineGap: 2 });
            y += cardH + 7;
        }
        y += 18;
        hairline(doc, y);
        y += 18;
        // Disclaimer — anchor near bottom if needed
        y = drawTextFlow(doc, result.disclaimer, ML, y, CW, { font: "Helvetica", fontSize: 7.5, fillColor: C.muted, lineGap: 2 }, nextSectionPage);
        pageFooter(doc, "04  ·  NEXT STEPS");
        doc.end();
    });
}
// ─── Layout helpers ───────────────────────────────────────────────────────────
function pageBg(doc) {
    doc.rect(0, 0, PW, PH).fill(C.bg);
}
function hairline(doc, y) {
    doc
        .moveTo(ML, y)
        .lineTo(ML + CW, y)
        .strokeColor(C.border)
        .lineWidth(0.5)
        .stroke();
}
function guardSpace(doc, neededPts, y, onPageBreak) {
    if (y + neededPts <= BODY_BOTTOM)
        return y;
    if (onPageBreak)
        return onPageBreak();
    doc.addPage();
    return doc.y;
}
function sectionHeader(doc, num, title, y) {
    hairline(doc, y);
    doc
        .font("Helvetica")
        .fontSize(8)
        .fillColor(C.muted)
        .text(`${num} OF 04  ·  VRIL LABS`, ML, y + 12, { characterSpacing: 1.5 });
    doc
        .font("Helvetica-Bold")
        .fontSize(28)
        .fillColor(C.white)
        .text(title.toUpperCase(), ML, y + 30, { characterSpacing: 0.5 });
    hairline(doc, y + 82);
    return y + 104;
}
function renderSectionChrome(doc, section) {
    const contentY = sectionHeader(doc, section.num, section.title, 55);
    pageFooter(doc, section.footerLabel);
    return contentY;
}
function darkCard(doc, x, y, w, h) {
    doc.save();
    doc
        .rect(x, y, w, h)
        .fillColor(C.surface)
        .strokeColor(C.border)
        .lineWidth(0.5)
        .fillAndStroke();
    doc.restore();
}
function pageFooter(doc, label) {
    doc
        .font("Helvetica")
        .fontSize(8)
        .fillColor(C.muted)
        .text(label, ML, PH - ML - 10, {
        width: CW,
        align: "center",
        characterSpacing: 1.5,
    });
}
function protoSection(doc, title, y) {
    doc
        .font("Helvetica-Bold")
        .fontSize(10)
        .fillColor(C.white)
        .text(title, ML, y, { characterSpacing: 1.5 });
    y += 16;
    hairline(doc, y);
    return y + 20;
}
function protoBlock(doc, label, body, y, onPageBreak) {
    return drawLabeledTextFlow(doc, label, body, y, {
        labelX: ML + 16,
        bodyX: ML + 16,
        width: CW - 16,
        labelGap: 13,
        blockGap: 14,
        labelStyle: {
            font: "Helvetica",
            fontSize: 8,
            fillColor: C.muted,
            characterSpacing: 1,
        },
        bodyStyle: {
            font: "Helvetica",
            fontSize: 10,
            fillColor: C.gray,
            lineGap: 2,
        },
    }, onPageBreak);
}
function drawIssueTitle(doc, title, priority, y, onPageBreak) {
    const titleStyle = {
        font: "Helvetica-Bold",
        fontSize: 15,
        fillColor: C.white,
        lineGap: 2,
    };
    const titleW = CW - 120;
    const badgeX = ML + CW - 100;
    const badgeColor = priority === "high" ? C.outOfRange
        : priority === "medium" ? C.inRange
            : C.muted;
    let remaining = title.trim();
    while (remaining.length > 0) {
        y = guardSpace(doc, 34, y, onPageBreak);
        doc.save();
        doc.rect(badgeX, y, 100, 22).strokeColor(badgeColor).lineWidth(0.5).stroke();
        doc.restore();
        doc
            .font("Helvetica-Bold")
            .fontSize(8)
            .fillColor(badgeColor)
            .text(priority.toUpperCase(), badgeX, y + 7, {
            width: 100,
            align: "center",
            characterSpacing: 1.5,
        });
        const [chunk, rest] = splitTextToFit(doc, remaining, titleW, BODY_BOTTOM - y, titleStyle);
        if (!chunk) {
            y = onPageBreak();
            continue;
        }
        applyTextStyle(doc, titleStyle);
        doc.text(chunk, ML, y, textOptions(titleW, titleStyle));
        y = Math.max(doc.y + 10, y + 34);
        if (!rest)
            return y;
        remaining = rest;
        y = onPageBreak();
    }
    return y;
}
function drawActionFlow(doc, label, detail, y, onPageBreak) {
    const labelStyle = {
        font: "Helvetica-Bold",
        fontSize: 10,
        fillColor: C.white,
    };
    const detailStyle = {
        font: "Helvetica",
        fontSize: 10,
        fillColor: C.gray,
        lineGap: 2,
    };
    let remaining = detail.trim();
    while (remaining.length > 0) {
        y = guardSpace(doc, 30, y, onPageBreak);
        applyTextStyle(doc, labelStyle);
        doc.text(label, ML + 14, y);
        y += 16;
        const [chunk, rest] = splitTextToFit(doc, remaining, CW - 14, BODY_BOTTOM - y, detailStyle);
        if (!chunk) {
            y = onPageBreak();
            continue;
        }
        applyTextStyle(doc, detailStyle);
        doc.text(chunk, ML + 14, y, textOptions(CW - 14, detailStyle));
        y = doc.y + 14;
        if (!rest)
            return y;
        remaining = rest;
        y = onPageBreak();
    }
    return y;
}
function drawLabeledTextFlow(doc, label, body, y, options, onPageBreak) {
    let remaining = body.trim();
    while (remaining.length > 0) {
        y = guardSpace(doc, options.labelGap + options.bodyStyle.fontSize * 2, y, onPageBreak);
        applyTextStyle(doc, options.labelStyle);
        doc.text(label, options.labelX, y, {
            characterSpacing: options.labelStyle.characterSpacing,
        });
        y += options.labelGap;
        const [chunk, rest] = splitTextToFit(doc, remaining, options.width, BODY_BOTTOM - y, options.bodyStyle);
        if (!chunk) {
            y = onPageBreak();
            continue;
        }
        applyTextStyle(doc, options.bodyStyle);
        doc.text(chunk, options.bodyX, y, textOptions(options.width, options.bodyStyle));
        y = doc.y + options.blockGap;
        if (!rest)
            return y;
        remaining = rest;
        y = onPageBreak();
    }
    return y;
}
function drawTextFlow(doc, text, x, y, width, style, onPageBreak) {
    let remaining = text.trim();
    if (!remaining)
        return y;
    while (remaining.length > 0) {
        const available = BODY_BOTTOM - y;
        if (available <= 0) {
            y = onPageBreak();
            continue;
        }
        const [chunk, rest] = splitTextToFit(doc, remaining, width, available, style);
        if (!chunk) {
            y = onPageBreak();
            continue;
        }
        applyTextStyle(doc, style);
        doc.text(chunk, x, y, textOptions(width, style));
        y = doc.y;
        if (!rest)
            return y;
        remaining = rest;
        y = onPageBreak();
    }
    return y;
}
function splitTextToFit(doc, text, width, maxHeight, style) {
    if (measureTextHeight(doc, text, width, style) <= maxHeight) {
        return [text, ""];
    }
    if (measureTextHeight(doc, text.slice(0, 1), width, style) > maxHeight) {
        return ["", text];
    }
    let low = 1;
    let high = text.length;
    let best = 1;
    while (low <= high) {
        const mid = Math.floor((low + high) / 2);
        const candidate = text.slice(0, mid).trimEnd();
        if (!candidate) {
            low = mid + 1;
            continue;
        }
        if (measureTextHeight(doc, candidate, width, style) <= maxHeight) {
            best = mid;
            low = mid + 1;
        }
        else {
            high = mid - 1;
        }
    }
    let cut = findSafeBreak(text, best);
    let chunk = text.slice(0, cut).trimEnd();
    if (!chunk) {
        cut = Math.max(best, 1);
        chunk = text.slice(0, cut).trimEnd() || text.slice(0, cut);
    }
    return [chunk, text.slice(cut).replace(/^\s+/, "")];
}
function findSafeBreak(text, index) {
    const start = Math.max(0, index - 80);
    for (let i = Math.min(index, text.length - 1); i >= start; i--) {
        if (/\s/.test(text[i]))
            return i;
    }
    return index;
}
function measureTextHeight(doc, text, width, style) {
    applyTextStyle(doc, style);
    return doc.heightOfString(text, textOptions(width, style));
}
function applyTextStyle(doc, style) {
    doc.font(style.font).fontSize(style.fontSize).fillColor(style.fillColor);
}
function textOptions(width, style) {
    return {
        width,
        lineGap: style.lineGap,
        characterSpacing: style.characterSpacing,
    };
}
//# sourceMappingURL=generate.js.map