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
const path = __importStar(require("path"));
const LOGO_PATH = path.join(__dirname, "..", "assets", "logo.png");
// ─── Design tokens ────────────────────────────────────────────────────────────
const C = {
    bg: "#FFFFFF",
    surface: "#F5F3EF", // warm card background
    surfaceAlt: "#EEF2F7", // cool running-header strip
    border: "#D8D2C8",
    borderAlt: "#C5D0DC",
    ink: "#0F1923", // primary text (was C.white — misleading name fixed)
    gray: "#4A4A4A",
    muted: "#7A746A",
    mutedAlt: "#7A8FA6",
    white: "#FFFFFF", // actual white
    accent: "#1A3A5C", // VRIL brand navy
    accentLight: "#2E6AA0",
    optimal: "#16A34A",
    inRange: "#B45309",
    outOfRange: "#C8202B",
};
// Font aliases — Helvetica for UI/labels, Times-Roman for reading copy
const F = {
    label: "Helvetica",
    labelBd: "Helvetica-Bold",
    body: "Times-Roman",
    bodyBd: "Times-Bold",
};
const PW = 595.28;
const PH = 841.89;
const ML = 50;
const CW = PW - ML * 2;
const BODY_BOTTOM = PH - ML - 26; // content must stay above footer
// ─── Utilities ────────────────────────────────────────────────────────────────
function makeReportId() {
    return "VRL-" + Date.now().toString(36).toUpperCase().slice(-6);
}
function fmtDate(d) {
    return d.toLocaleDateString("en-US", { year: "numeric", month: "short", day: "numeric" });
}
function generateActionPlanPDF(result, opts) {
    return new Promise((resolve, reject) => {
        const name = opts.patientName ?? "Your";
        const reportId = opts.patientId ?? makeReportId();
        const collDate = opts.collectionDate ?? opts.date ?? fmtDate(new Date());
        const rptDate = opts.date ?? fmtDate(new Date());
        const physician = opts.orderingPhysician ?? "VRIL Labs AI";
        const dob = opts.patientDOB;
        // bufferPages enables the end-loop that stamps "Page N of M" on every page
        const doc = new pdfkit_1.default({
            size: "A4",
            bufferPages: true,
            margins: { top: ML, bottom: ML, left: ML, right: ML },
            info: { Title: `${name} — Action Plan`, Author: "VRIL Labs" },
        });
        // ── Section + page tracking ────────────────────────────────────────────────
        let activeSection = null;
        const pageLabels = [];
        // Cover page is the first page (PDFDocument constructor creates it;
        // pageAdded does NOT fire for it, so we push its label manually).
        pageLabels.push("VRIL LABS  ·  AUTONOMOUS HEALTH INTELLIGENCE");
        doc.on("pageAdded", () => {
            pageBg(doc);
            drawRunningHeader(doc, name, reportId, rptDate); // fix #3
            if (activeSection) {
                const contentY = renderSectionChrome(doc, activeSection);
                doc.x = ML;
                doc.y = contentY;
                pageLabels.push(activeSection.footerLabel);
            }
            else {
                pageLabels.push("VRIL LABS  ·  AUTONOMOUS HEALTH INTELLIGENCE");
            }
        });
        const stream = fs.createWriteStream(opts.outputPath);
        doc.pipe(stream);
        stream.on("error", reject);
        stream.on("finish", resolve);
        const openSection = (section) => {
            activeSection = section;
            doc.addPage();
            return doc.y;
        };
        const nextSectionPage = () => {
            doc.addPage();
            return doc.y;
        };
        // ─────────────────────────────────────────────────────────────────────────
        // COVER PAGE
        // ─────────────────────────────────────────────────────────────────────────
        pageBg(doc);
        // Top accent band (fix #16: brand presence)
        doc.rect(0, 0, PW, 6).fill(C.accent);
        // Logo image + wordmark (fix #16)
        doc.image(LOGO_PATH, ML, 16, { width: 34, height: 34 });
        doc.font(F.labelBd).fontSize(9).fillColor(C.accent)
            .text("VRIL LABS", ML + 42, 21, { characterSpacing: 2.5 });
        doc.font(F.label).fontSize(7.5).fillColor(C.mutedAlt)
            .text("AUTONOMOUS HEALTH INTELLIGENCE", ML + 42, 34, { characterSpacing: 1.5 });
        // Patient name block — positioned dynamically at ~42% down the page (fix #7)
        const coverMidY = Math.round(PH * 0.42);
        doc.font(F.label).fontSize(8).fillColor(C.mutedAlt)
            .text("PERSONALIZED ACTION PLAN", ML, coverMidY - 26, { characterSpacing: 2.5 });
        doc.font(F.labelBd).fontSize(34).fillColor(C.ink)
            .text(name.toUpperCase(), ML, coverMidY, { width: CW, characterSpacing: 0.8 });
        const afterNameY = doc.y + 8;
        doc.font(F.body).fontSize(10.5).fillColor(C.gray)
            .text("Bloodwork Analysis  ·  Supplement & Peptide Protocol  ·  Monitored Issues", ML, afterNameY, { width: CW });
        const afterSubY = doc.y + 22;
        hairline(doc, afterSubY);
        // Patient metadata block (fix #10)
        const metaItems = [
            ["COLLECTION DATE", collDate],
            ["REPORT DATE", rptDate],
            ["REPORT ID", reportId],
            ["ORDERING PHYSICIAN", physician],
        ];
        if (dob)
            metaItems.push(["DATE OF BIRTH", dob]);
        const metaCols = Math.min(metaItems.length, 4);
        const metaColW = CW / metaCols;
        const metaStartY = afterSubY + 18;
        for (let mi = 0; mi < metaItems.length; mi++) {
            const [mlabel, mval] = metaItems[mi];
            const col = mi % 4;
            const row = Math.floor(mi / 4);
            const mx = ML + col * metaColW;
            const my = metaStartY + row * 36;
            doc.font(F.label).fontSize(7).fillColor(C.muted)
                .text(mlabel, mx, my, { characterSpacing: 1, width: metaColW - 10 });
            doc.font(F.labelBd).fontSize(9.5).fillColor(C.ink)
                .text(mval, mx, my + 12, { width: metaColW - 10 });
        }
        const metaEndY = metaStartY + Math.ceil(metaItems.length / 4) * 36 + 12;
        hairline(doc, metaEndY);
        // Table of contents
        const tocItems = [
            ["01", "HEALTH REPORT", "Score, biological age, and biomarker category grades"],
            ["02", "MONITORED ISSUES", "Key findings with root cause analysis and action steps"],
            ["03", "PROTOCOL", "Lifestyle, nutrition, peptides, supplementation, and diagnostics"],
            ["04", "NEXT STEPS", "Follow-up schedule and your active stack"],
        ];
        let tocY = metaEndY + 22;
        for (const [tnum, ttitle, tdesc] of tocItems) {
            doc.font(F.label).fontSize(8.5).fillColor(C.accent)
                .text(tnum, ML, tocY, { characterSpacing: 1 });
            doc.font(F.labelBd).fontSize(11).fillColor(C.ink)
                .text(ttitle, ML + 28, tocY - 1, { characterSpacing: 0.4 });
            doc.font(F.body).fontSize(9).fillColor(C.gray)
                .text(tdesc, ML + 28, tocY + 14, { width: CW - 28 });
            tocY += 52;
        }
        // Bottom accent band
        doc.rect(0, PH - 6, PW, 6).fill(C.accent);
        // ─────────────────────────────────────────────────────────────────────────
        // SECTION 1: HEALTH REPORT
        // ─────────────────────────────────────────────────────────────────────────
        let y = openSection({ num: "01", title: "Health Report", footerLabel: "01  ·  HEALTH REPORT" });
        const hr = result.healthReport;
        const cardW = (CW - 12) / 2;
        // Pre-calculate card heights so text never overflows
        doc.font(F.body).fontSize(9);
        const scoreLabelH = doc.heightOfString(hr.scoreLabel, { width: cardW - 36, lineGap: 3 });
        const bioCompH = hr.biologicalAge.comparison
            ? doc.heightOfString(hr.biologicalAge.comparison, { width: cardW - 36, lineGap: 3 }) : 0;
        const scoreCardH = Math.max(116, 36 + 52 + 10 + scoreLabelH + 16);
        const bioCardH = Math.max(116, 36 + 52 + 10 + bioCompH + 16);
        const rowCardH = Math.max(scoreCardH, bioCardH);
        // Score card — left accent bar signals brand presence on every card
        darkCard(doc, ML, y, cardW, rowCardH);
        doc.rect(ML, y, 4, rowCardH).fill(C.accent);
        doc.font(F.label).fontSize(7.5).fillColor(C.mutedAlt)
            .text("HEALTH SCORE", ML + 16, y + 16, { characterSpacing: 1.5 });
        const scoreColor = hr.score >= 80 ? C.optimal : hr.score >= 60 ? C.inRange : C.outOfRange;
        doc.font(F.labelBd).fontSize(44).fillColor(scoreColor)
            .text(String(hr.score), ML + 16, y + 34);
        doc.font(F.body).fontSize(9).fillColor(C.gray)
            .text(hr.scoreLabel, ML + 16, y + rowCardH - scoreLabelH - 16, { width: cardW - 36, lineGap: 3 });
        // Biological age card
        const bx = ML + cardW + 12;
        darkCard(doc, bx, y, cardW, rowCardH);
        doc.rect(bx, y, 4, rowCardH).fill(C.accent);
        doc.font(F.label).fontSize(7.5).fillColor(C.mutedAlt)
            .text("BIOLOGICAL AGE", bx + 16, y + 16, { characterSpacing: 1.5 });
        const bioAge = hr.biologicalAge.estimate != null ? String(hr.biologicalAge.estimate) : "—";
        doc.font(F.labelBd).fontSize(44).fillColor(C.ink)
            .text(bioAge, bx + 16, y + 34);
        if (hr.biologicalAge.comparison) {
            doc.font(F.body).fontSize(9).fillColor(C.gray)
                .text(hr.biologicalAge.comparison, bx + 16, y + rowCardH - bioCompH - 16, { width: cardW - 36, lineGap: 3 });
        }
        y += rowCardH + 14;
        // Biomarker summary card (fix #5: 8pt bar; fix #17: better visual hierarchy)
        drawBiomarkerSummaryCard(doc, hr.biomarkerSummary, ML, y, CW);
        y += 96;
        hairline(doc, y);
        y += 22;
        // Category grades (fix #11: filled rounded chips)
        const drawCategoryGradesHeading = (startY) => {
            doc.font(F.label).fontSize(8).fillColor(C.muted)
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
            if (gradeY + 32 > BODY_BOTTOM) {
                gradeY = drawCategoryGradesHeading(nextSectionPage());
                gradeCol = 0;
            }
            const gx = ML + gradeCol * gColW;
            const gc = g.grade === "A" ? C.optimal
                : g.grade === "B" ? C.inRange
                    : g.grade === "C" ? C.gray
                        : C.outOfRange;
            doc.save();
            doc.roundedRect(gx, gradeY, 28, 28, 5).fill(gc);
            doc.restore();
            doc.font(F.labelBd).fontSize(13).fillColor(C.white)
                .text(g.grade, gx, gradeY + 7, { width: 28, align: "center" });
            doc.font(F.body).fontSize(10).fillColor(C.ink)
                .text(g.name, gx + 36, gradeY + 9);
            if (gradeCol === 1) {
                gradeCol = 0;
                gradeY += 40;
            }
            else
                gradeCol = 1;
        }
        // ─────────────────────────────────────────────────────────────────────────
        // SECTION 2: MONITORED ISSUES
        // ─────────────────────────────────────────────────────────────────────────
        y = openSection({ num: "02", title: "Monitored Issues", footerLabel: "02  ·  MONITORED ISSUES" });
        doc.font(F.body).fontSize(10).fillColor(C.gray)
            .text(`${result.monitoredIssues.length} issues identified and ranked by priority.`, ML, y, { width: CW });
        y = doc.y + 16;
        hairline(doc, y);
        y += 24;
        for (let idx = 0; idx < result.monitoredIssues.length; idx++) {
            const issue = result.monitoredIssues[idx];
            y = guardSpace(doc, 100, y, nextSectionPage);
            // Issue number in accent color
            doc.font(F.label).fontSize(8).fillColor(C.accent)
                .text(String(idx + 1).padStart(2, "0"), ML, y, { characterSpacing: 1 });
            y += 16;
            // Title + priority badge (fix #15: filled pill)
            y = drawIssueTitle(doc, issue.title, issue.priority, y, nextSectionPage);
            // Summary (body font — fix #1)
            y = drawTextFlow(doc, issue.summary, ML, y, CW, { font: F.body, fontSize: 10, fillColor: C.gray, lineGap: 3 }, nextSectionPage) + 18;
            // Marker rows (fix #4: left color bar + status pill + zone indicator)
            for (const marker of issue.markers) {
                y = guardSpace(doc, 50, y, nextSectionPage);
                const mColor = marker.status === "optimal" ? C.optimal
                    : marker.status === "normal" ? C.inRange
                        : C.outOfRange;
                const mLabel = marker.status === "optimal" ? "OPTIMAL"
                    : marker.status === "normal" ? "IN RANGE"
                        : "OUT OF RANGE";
                // Row background + left color bar
                doc.save();
                doc.rect(ML, y, CW, 36).fill(C.surface);
                doc.rect(ML, y, 4, 36).fill(mColor);
                doc.restore();
                doc.font(F.labelBd).fontSize(10).fillColor(C.ink)
                    .text(marker.name, ML + 14, y + 8, { width: CW / 2 - 14 });
                doc.font(F.label).fontSize(9).fillColor(C.gray)
                    .text(marker.value, ML + CW / 2, y + 10, { width: 80 });
                // Filled status pill (fix #15)
                drawStatusPill(doc, mLabel, mColor, ML + CW - 100, y + 9, 96);
                y += 38;
                // 3-zone range indicator (fix #4)
                drawZoneIndicator(doc, marker.status, ML, y, CW, 6);
                y += 12;
            }
            y += 8;
            // What this means / Potential causes
            for (const [label, body] of [
                ["WHAT THIS MEANS", issue.whatThisMeans],
                ["POTENTIAL CAUSES", issue.potentialCauses],
            ]) {
                y = drawLabeledTextFlow(doc, label, body, y, {
                    labelX: ML, bodyX: ML, width: CW, labelGap: 14, blockGap: 16,
                    labelStyle: { font: F.label, fontSize: 8, fillColor: C.muted, characterSpacing: 1.2 },
                    bodyStyle: { font: F.body, fontSize: 10, fillColor: C.gray, lineGap: 3 },
                }, nextSectionPage);
            }
            // Recommended actions (fix #12: numbered badge)
            y = guardSpace(doc, 50, y, nextSectionPage);
            doc.font(F.label).fontSize(8).fillColor(C.muted)
                .text("RECOMMENDED ACTIONS", ML, y, { characterSpacing: 1.2 });
            y += 16;
            for (let ai = 0; ai < issue.recommendedActions.length; ai++) {
                const action = issue.recommendedActions[ai];
                y = drawActionFlow(doc, ai + 1, action.label, action.detail, y, nextSectionPage);
            }
            y += 14;
            if (y < BODY_BOTTOM - 2)
                hairline(doc, y);
            y += 24;
        }
        // ─────────────────────────────────────────────────────────────────────────
        // SECTION 3: PROTOCOL
        // ─────────────────────────────────────────────────────────────────────────
        y = openSection({ num: "03", title: "Protocol", footerLabel: "03  ·  PROTOCOL" });
        doc.font(F.body).fontSize(10).fillColor(C.gray)
            .text("Your personalized protocol covers lifestyle, nutrition, peptides, supplementation, and diagnostic follow-up. Re-test in 8–12 weeks to measure progress.", ML, y, { width: CW, lineGap: 3 });
        y = doc.y + 30;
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
            doc.font(F.labelBd).fontSize(10).fillColor(C.ink)
                .text(label.toUpperCase(), ML, y, { characterSpacing: 0.5 });
            y += 18;
            for (const item of items) {
                doc.font(F.body).fontSize(10);
                const itemH = doc.heightOfString(item, { width: CW - 20, lineGap: 3 });
                y = guardSpace(doc, itemH + 10, y);
                // Accent dot bullet (fix #13)
                doc.circle(ML + 7, y + 7, 2.5).fill(C.accent);
                doc.font(F.body).fontSize(10).fillColor(C.gray)
                    .text(item, ML + 18, y, { width: CW - 18, lineGap: 3 });
                y = doc.y + 7;
            }
            y += 12;
        }
        // NUTRITION
        y = guardSpace(doc, 60, y, nextSectionPage);
        y = protoSection(doc, "NUTRITION", y);
        for (const n of result.protocol.nutrition) {
            doc.font(F.labelBd).fontSize(11);
            const ntitleH = doc.heightOfString(n.title, { width: CW });
            y = guardSpace(doc, ntitleH + 80, y, nextSectionPage);
            doc.font(F.labelBd).fontSize(11).fillColor(C.ink).text(n.title, ML, y);
            y = doc.y + 12;
            y = protoBlock(doc, "WHAT IT LOOKS LIKE", n.whatItLooksLike, y, nextSectionPage);
            y = protoBlock(doc, "WHY ADOPT THIS", n.whyAdoptThis, y, nextSectionPage);
            if (n.examples.length > 0) {
                y = guardSpace(doc, 40, y, nextSectionPage);
                doc.font(F.label).fontSize(8).fillColor(C.muted)
                    .text("EXAMPLES", ML + 18, y, { characterSpacing: 1 });
                y += 14;
                for (const ex of n.examples) {
                    doc.font(F.body).fontSize(10);
                    const exH = doc.heightOfString(ex, { width: CW - 30, lineGap: 3 });
                    y = guardSpace(doc, exH + 8, y);
                    doc.circle(ML + 25, y + 7, 2.5).fill(C.accent);
                    doc.font(F.body).fontSize(10).fillColor(C.gray)
                        .text(ex, ML + 36, y, { width: CW - 36, lineGap: 3 });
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
                doc.font(F.labelBd).fontSize(11);
                const pnameH = doc.heightOfString(p.name, { width: CW });
                doc.font(F.body).fontSize(10);
                const pwiH = doc.heightOfString(p.whatItIs, { width: CW - 20, lineGap: 3 });
                const pwmH = doc.heightOfString(p.whyItMatters, { width: CW - 20, lineGap: 3 });
                const phuH = doc.heightOfString(p.howToUseIt, { width: CW - 20, lineGap: 3 });
                const pmoH = doc.heightOfString(p.monitoring, { width: CW - 20, lineGap: 3 });
                const peptideH = pnameH + 12 +
                    (13 + pwiH + 14) + (13 + pwmH + 14) + (13 + phuH + 14) + (13 + pmoH + 14) + 12;
                if (peptideH <= BODY_BOTTOM - y)
                    y = guardSpace(doc, peptideH, y, nextSectionPage);
                else
                    y = guardSpace(doc, pnameH + 100, y, nextSectionPage);
                doc.font(F.labelBd).fontSize(11).fillColor(C.ink).text(p.name, ML, y);
                y = doc.y + 12;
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
            doc.font(F.labelBd).fontSize(11);
            const snameH = doc.heightOfString(s.name, { width: CW });
            doc.font(F.body).fontSize(10);
            const wiH = doc.heightOfString(s.whatItIs, { width: CW - 20, lineGap: 3 });
            const wmH = doc.heightOfString(s.whyItMatters, { width: CW - 20, lineGap: 3 });
            const htH = doc.heightOfString(s.howToTakeIt, { width: CW - 20, lineGap: 3 });
            const suppH = snameH + 12 + (13 + wiH + 14) + (13 + wmH + 14) + (13 + htH + 14) + 12;
            if (suppH <= BODY_BOTTOM - y)
                y = guardSpace(doc, suppH, y, nextSectionPage);
            else
                y = guardSpace(doc, snameH + 80, y, nextSectionPage);
            doc.font(F.labelBd).fontSize(11).fillColor(C.ink).text(s.name, ML, y);
            y = doc.y + 12;
            y = protoBlock(doc, "WHAT IT IS", s.whatItIs, y, nextSectionPage);
            y = protoBlock(doc, "WHY IT MATTERS", s.whyItMatters, y, nextSectionPage);
            y = protoBlock(doc, "HOW TO TAKE IT", s.howToTakeIt, y, nextSectionPage);
            y += 12;
        }
        // DIAGNOSTIC TESTS
        y = guardSpace(doc, 60, y, nextSectionPage);
        y = protoSection(doc, "DIAGNOSTIC TESTS", y);
        for (const t of result.protocol.diagnosticTests) {
            doc.font(F.labelBd).fontSize(11);
            const tnameH = doc.heightOfString(t.name, { width: CW });
            doc.font(F.body).fontSize(10);
            const twiH = doc.heightOfString(t.whatItIs, { width: CW - 20, lineGap: 3 });
            const twtH = doc.heightOfString(t.whyTestIt, { width: CW - 20, lineGap: 3 });
            const testH = tnameH + 12 + (13 + twiH + 14) + (13 + twtH + 14) + 12;
            if (testH <= BODY_BOTTOM - y)
                y = guardSpace(doc, testH, y, nextSectionPage);
            else
                y = guardSpace(doc, tnameH + 60, y, nextSectionPage);
            doc.font(F.labelBd).fontSize(11).fillColor(C.ink).text(t.name, ML, y);
            y = doc.y + 12;
            y = protoBlock(doc, "WHAT IT IS", t.whatItIs, y, nextSectionPage);
            y = protoBlock(doc, "WHY TEST IT", t.whyTestIt, y, nextSectionPage);
            y += 12;
        }
        // ─────────────────────────────────────────────────────────────────────────
        // SECTION 4: NEXT STEPS
        // ─────────────────────────────────────────────────────────────────────────
        y = openSection({ num: "04", title: "Next Steps", footerLabel: "04  ·  NEXT STEPS" });
        doc.font(F.body).fontSize(10).fillColor(C.gray)
            .text("Schedule your follow-up blood panel in 8–12 weeks to measure the impact of your protocol and make data-driven adjustments.", ML, y, { width: CW, lineGap: 3 });
        y = doc.y + 28;
        hairline(doc, y);
        y += 24;
        const drawStackHeading = (startY) => {
            doc.font(F.label).fontSize(8).fillColor(C.muted)
                .text("YOUR ACTION STACK", ML, startY, { characterSpacing: 1.5 });
            return startY + 22;
        };
        y = guardSpace(doc, 40, y, nextSectionPage);
        y = drawStackHeading(y);
        for (const p of result.protocol.peptides) {
            doc.font(F.labelBd).fontSize(10);
            const nameH = doc.heightOfString(p.name, { width: CW - 32 });
            doc.font(F.body).fontSize(9);
            const usageH = doc.heightOfString(p.howToUseIt, { width: CW - 32, lineGap: 3 });
            const cardH = nameH + usageH + 52;
            if (y + cardH > BODY_BOTTOM)
                y = drawStackHeading(nextSectionPage());
            drawStackCard(doc, "PEPTIDE PROTOCOL", p.name, p.howToUseIt, ML, y, CW, cardH, C.accent);
            y += cardH + 8;
        }
        for (const s of result.protocol.supplements) {
            doc.font(F.labelBd).fontSize(10);
            const nameH = doc.heightOfString(s.name, { width: CW - 32 });
            doc.font(F.body).fontSize(9);
            const doseH = doc.heightOfString(s.howToTakeIt, { width: CW - 32, lineGap: 3 });
            const cardH = nameH + doseH + 52;
            if (y + cardH > BODY_BOTTOM)
                y = drawStackHeading(nextSectionPage());
            drawStackCard(doc, "SUPPLEMENT", s.name, s.howToTakeIt, ML, y, CW, cardH, C.accentLight);
            y += cardH + 8;
        }
        y += 14;
        hairline(doc, y);
        y += 16;
        // Disclaimer in a demarcated box (fix #18)
        doc.font(F.body).fontSize(7.5);
        const disclaimerH = doc.heightOfString(result.disclaimer, { width: CW - 24, lineGap: 2 });
        y = guardSpace(doc, disclaimerH + 28, y, nextSectionPage);
        doc.save();
        doc.rect(ML, y, CW, disclaimerH + 24).fill(C.surface);
        doc.rect(ML, y, 3, disclaimerH + 24).fill(C.muted);
        doc.restore();
        doc.font(F.body).fontSize(7.5).fillColor(C.muted)
            .text(result.disclaimer, ML + 14, y + 12, { width: CW - 24, lineGap: 2 });
        // ─────────────────────────────────────────────────────────────────────────
        // STAMP FOOTERS WITH PAGE NUMBERS
        // fix #2: Page N of M via bufferPages end-loop
        // fix #6: footers are ONLY drawn here — never inside pageAdded or section ends
        // ─────────────────────────────────────────────────────────────────────────
        const range = doc.bufferedPageRange();
        const totalPages = range.count;
        for (let i = 0; i < totalPages; i++) {
            doc.switchToPage(range.start + i);
            pageFooter(doc, pageLabels[i] ?? "", i + 1, totalPages);
        }
        doc.flushPages();
        doc.end();
    });
}
// ─── Drawing primitives ───────────────────────────────────────────────────────
function pageBg(doc) {
    doc.rect(0, 0, PW, PH).fill(C.bg);
}
// fix #3: patient identity strip on every non-cover page
function drawRunningHeader(doc, name, reportId, date) {
    doc.rect(0, 0, PW, 36).fill(C.surfaceAlt);
    doc.moveTo(0, 36).lineTo(PW, 36).strokeColor(C.borderAlt).lineWidth(0.5).stroke();
    // Small logo mark in running header
    doc.image(LOGO_PATH, ML, 10, { width: 16, height: 16 });
    doc.font(F.labelBd).fontSize(7.5).fillColor(C.accent)
        .text(name.toUpperCase(), ML + 22, 13, { characterSpacing: 0.8, width: CW * 0.35 });
    doc.font(F.label).fontSize(7.5).fillColor(C.mutedAlt)
        .text(`REPORT  ${reportId}`, ML, 13, { width: CW, align: "center", characterSpacing: 0.8 });
    doc.font(F.label).fontSize(7.5).fillColor(C.mutedAlt)
        .text(date, ML, 13, { width: CW, align: "right" });
}
function hairline(doc, y) {
    doc.moveTo(ML, y).lineTo(ML + CW, y)
        .strokeColor(C.border).lineWidth(0.5).stroke();
}
function guardSpace(doc, neededPts, y, onPageBreak) {
    if (y + neededPts <= BODY_BOTTOM)
        return y;
    if (onPageBreak)
        return onPageBreak();
    doc.addPage();
    return doc.y;
}
// fix #9: colored accent rule replaces plain hairline pair
function sectionHeader(doc, num, title, y) {
    doc.rect(ML, y, CW, 2).fill(C.accent);
    y += 10;
    doc.font(F.label).fontSize(8).fillColor(C.mutedAlt)
        .text(`${num} OF 04  ·  VRIL LABS`, ML, y, { characterSpacing: 1.5 });
    doc.font(F.labelBd).fontSize(26).fillColor(C.ink)
        .text(title.toUpperCase(), ML, y + 18, { characterSpacing: 0.4 });
    const titleEndY = doc.y + 8;
    hairline(doc, titleEndY);
    return titleEndY + 20;
}
function renderSectionChrome(doc, section) {
    // Footer is NOT drawn here — it is stamped in the end-loop (fix #6)
    return sectionHeader(doc, section.num, section.title, 52);
}
function darkCard(doc, x, y, w, h) {
    doc.save();
    doc.rect(x, y, w, h).fill(C.surface);
    doc.rect(x, y, w, h).strokeColor(C.border).lineWidth(0.5).stroke();
    doc.restore();
}
// fix #5 + #17: taller status bar, varying count emphasis, percentage labels
function drawBiomarkerSummaryCard(doc, bms, x, y, w) {
    const cardH = 82;
    darkCard(doc, x, y, w, cardH);
    doc.rect(x, y, 4, cardH).fill(C.accent);
    const total = Math.max(bms.optimal + bms.inRange + bms.outOfRange, 1);
    const stats = [
        { count: bms.outOfRange, color: C.outOfRange, label: "OUT OF RANGE", numSize: 28 },
        { count: bms.inRange, color: C.inRange, label: "IN RANGE", numSize: 22 },
        { count: bms.optimal, color: C.optimal, label: "OPTIMAL", numSize: 22 },
    ];
    const colW = (w - 4) / 3;
    for (let i = 0; i < stats.length; i++) {
        const s = stats[i];
        const cx = x + 4 + i * colW;
        const pct = Math.round((s.count / total) * 100);
        const ink = s.count > 0 ? s.color : C.muted;
        doc.circle(cx + 16, y + 26, 5).fill(ink);
        doc.font(F.labelBd).fontSize(s.numSize).fillColor(ink)
            .text(String(s.count), cx + 30, y + (s.numSize === 28 ? 10 : 14));
        doc.font(F.label).fontSize(7.5).fillColor(C.muted)
            .text(s.label, cx + 30, y + 44, { characterSpacing: 0.8 });
        doc.font(F.label).fontSize(7.5).fillColor(C.mutedAlt)
            .text(`${pct}%`, cx + 30, y + 55);
    }
    // 8pt status bar (fix #5)
    const barY = y + cardH - 12;
    const outW = (bms.outOfRange / total) * w;
    const inW = (bms.inRange / total) * w;
    const optW = (bms.optimal / total) * w;
    if (outW > 0)
        doc.rect(x, barY, outW, 8).fill(C.outOfRange);
    if (inW > 0)
        doc.rect(x + outW, barY, inW, 8).fill(C.inRange);
    if (optW > 0)
        doc.rect(x + outW + inW, barY, optW, 8).fill(C.optimal);
}
// fix #15: filled rounded pill for status labels
function drawStatusPill(doc, label, color, x, y, width) {
    const h = 18;
    doc.save();
    doc.roundedRect(x, y, width, h, h / 2).fill(color);
    doc.restore();
    doc.font(F.label).fontSize(7).fillColor(C.white)
        .text(label, x, y + 5.5, { width, align: "center", characterSpacing: 0.8 });
}
// fix #4: 3-zone range indicator showing where status falls in the spectrum
function drawZoneIndicator(doc, status, x, y, width, height) {
    const zones = [
        { status: "out_of_range", bright: C.outOfRange, dim: "#FAD5D6" },
        { status: "normal", bright: C.inRange, dim: "#FEF0CC" },
        { status: "optimal", bright: C.optimal, dim: "#DCFCE7" },
    ];
    const segW = (width - 4) / 3;
    for (let i = 0; i < 3; i++) {
        const z = zones[i];
        const active = z.status === status;
        const zx = x + i * (segW + 2);
        doc.rect(zx, y, segW, height).fill(active ? z.bright : z.dim);
    }
}
// Stack cards for the Next Steps action stack
function drawStackCard(doc, typeLabel, name, detail, x, y, w, h, accentColor) {
    doc.save();
    doc.rect(x, y, w, h).fill(C.surface);
    doc.rect(x, y, 4, h).fill(accentColor);
    doc.rect(x, y, w, h).strokeColor(C.border).lineWidth(0.5).stroke();
    doc.restore();
    doc.font(F.label).fontSize(7.5).fillColor(C.mutedAlt)
        .text(typeLabel, x + 14, y + 12, { characterSpacing: 1.2 });
    doc.font(F.labelBd).fontSize(10).fillColor(C.ink)
        .text(name, x + 14, y + 26, { width: w - 28 });
    const nameEndY = doc.y + 6;
    doc.font(F.body).fontSize(9).fillColor(C.muted)
        .text(detail, x + 14, nameEndY, { width: w - 28, lineGap: 2 });
}
// fix #2: section label (left) + Page N of M (right) + thin top rule
function pageFooter(doc, label, pageNum, totalPages) {
    const fy = PH - ML - 12;
    doc.moveTo(ML, fy - 8).lineTo(ML + CW, fy - 8)
        .strokeColor(C.border).lineWidth(0.3).stroke();
    doc.font(F.label).fontSize(7.5).fillColor(C.muted)
        .text(label, ML, fy, { width: CW * 0.7, characterSpacing: 1.5 });
    doc.font(F.label).fontSize(7.5).fillColor(C.muted)
        .text(`PAGE  ${pageNum}  OF  ${totalPages}`, ML, fy, { width: CW, align: "right", characterSpacing: 1 });
}
// fix #9: left accent rule + bold label for protocol section headers
function protoSection(doc, title, y) {
    doc.rect(ML, y, 3, 17).fill(C.accent);
    doc.font(F.labelBd).fontSize(11).fillColor(C.ink)
        .text(title, ML + 12, y + 1, { characterSpacing: 1.2 });
    y += 21;
    hairline(doc, y);
    return y + 18;
}
// fix #14: accent tick before each sub-label; body copy in Times-Roman
function protoBlock(doc, label, body, y, onPageBreak) {
    y = guardSpace(doc, 40, y, onPageBreak);
    doc.rect(ML + 12, y, 2, 10).fill(C.accent);
    return drawLabeledTextFlow(doc, label, body, y, {
        labelX: ML + 18,
        bodyX: ML + 18,
        width: CW - 18,
        labelGap: 13,
        blockGap: 14,
        labelStyle: { font: F.label, fontSize: 8, fillColor: C.muted, characterSpacing: 1 },
        bodyStyle: { font: F.body, fontSize: 10, fillColor: C.gray, lineGap: 3 },
    }, onPageBreak);
}
// fix #15: filled pill priority badge; fix #1: label in labelBd font
function drawIssueTitle(doc, title, priority, y, onPageBreak) {
    const titleStyle = {
        font: F.labelBd, fontSize: 15, fillColor: C.ink, lineGap: 2,
    };
    const titleW = CW - 110;
    const badgeX = ML + CW - 94;
    const badgeColor = priority === "high" ? C.outOfRange
        : priority === "medium" ? C.inRange
            : C.muted;
    let remaining = title.trim();
    while (remaining.length > 0) {
        y = guardSpace(doc, 34, y, onPageBreak);
        // Filled rounded-pill badge (fix #15)
        doc.save();
        doc.roundedRect(badgeX, y + 2, 90, 20, 10).fill(badgeColor);
        doc.restore();
        doc.font(F.labelBd).fontSize(7.5).fillColor(C.white)
            .text(priority.toUpperCase(), badgeX, y + 8.5, {
            width: 90, align: "center", characterSpacing: 1.2,
        });
        const [chunk, rest] = splitTextToFit(doc, remaining, titleW, BODY_BOTTOM - y, titleStyle);
        if (!chunk) {
            y = onPageBreak();
            continue;
        }
        applyTextStyle(doc, titleStyle);
        doc.text(chunk, ML, y, textOptions(titleW, titleStyle));
        y = Math.max(doc.y + 10, y + 36);
        if (!rest)
            return y;
        remaining = rest;
        y = onPageBreak();
    }
    return y;
}
// fix #12: filled numbered circle badge; indent label + detail below it
function drawActionFlow(doc, num, label, detail, y, onPageBreak) {
    const labelStyle = { font: F.labelBd, fontSize: 10, fillColor: C.ink };
    const detailStyle = { font: F.body, fontSize: 10, fillColor: C.gray, lineGap: 3 };
    const indent = ML + 28;
    let remaining = detail.trim();
    while (remaining.length > 0) {
        y = guardSpace(doc, 34, y, onPageBreak);
        // Numbered badge
        doc.save();
        doc.circle(ML + 10, y + 9, 9).fill(C.accent);
        doc.restore();
        doc.font(F.labelBd).fontSize(7.5).fillColor(C.white)
            .text(String(num), ML + 1, y + 5, { width: 18, align: "center" });
        applyTextStyle(doc, labelStyle);
        doc.text(label, indent, y);
        y += 16;
        const [chunk, rest] = splitTextToFit(doc, remaining, CW - 28, BODY_BOTTOM - y, detailStyle);
        if (!chunk) {
            y = onPageBreak();
            continue;
        }
        applyTextStyle(doc, detailStyle);
        doc.text(chunk, indent, y, textOptions(CW - 28, detailStyle));
        y = doc.y + 14;
        if (!rest)
            return y;
        remaining = rest;
        y = onPageBreak();
    }
    return y;
}
// ─── Text flow utilities (unchanged logic, updated font references) ────────────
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
    if (measureTextHeight(doc, text, width, style) <= maxHeight)
        return [text, ""];
    if (measureTextHeight(doc, text.slice(0, 1), width, style) > maxHeight)
        return ["", text];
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