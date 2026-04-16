'use strict';

/**
 * generateBloodworkPDF
 * Purpose-built PDF for Baseline Scan results.
 * Input shape: { biomarkers[], overall_score, biological_age, insights[], peptide_stack }
 * Output: writes a PDF to opts.outputPath and resolves when done.
 */

const PDFDocument = require('pdfkit');
const fs          = require('fs');
const path        = require('path');

const LOGO_PATH = path.join(__dirname, '../../vendor/vril-biohacker-engine/dist/assets/logo.png');

// ── Design tokens (matching action-plan palette) ──────────────────────────────
const C = {
  bg:          '#FFFFFF',
  surface:     '#F5F3EF',
  border:      '#D8D2C8',
  ink:         '#0F1923',
  gray:        '#4A4A4A',
  muted:       '#7A746A',
  white:       '#FFFFFF',
  accent:      '#1A3A5C',
  accentLight: '#2E6AA0',
  optimal:     '#16A34A',
  inRange:     '#B45309',
  outOfRange:  '#C8202B',
};

const F = {
  label:   'Helvetica',
  labelBd: 'Helvetica-Bold',
  body:    'Times-Roman',
  bodyBd:  'Times-Bold',
};

// A4 dimensions & margins
const PW = 595.28;
const PH = 841.89;
const ML = 48;
const CW = PW - ML * 2;
const FOOTER_Y  = PH - ML - 12;
const BODY_BOTTOM = PH - ML - 36;

const CATEGORY_ORDER = ['hormones', 'lipids', 'cbc', 'metabolic', 'inflammation', 'liver', 'kidney', 'other'];

function statusColor(status) {
  switch ((status || '').toLowerCase()) {
    case 'optimal':
    case 'normal':   return C.optimal;
    case 'low':
    case 'high':     return C.inRange;
    case 'critical': return C.outOfRange;
    default:         return C.muted;
  }
}

function statusLabel(status) {
  switch ((status || '').toLowerCase()) {
    case 'normal':   return 'NORMAL';
    case 'optimal':  return 'OPTIMAL';
    case 'low':      return 'LOW';
    case 'high':     return 'HIGH';
    case 'critical': return 'CRITICAL';
    default:         return (status || 'UNKNOWN').toUpperCase();
  }
}

// ── Helpers ───────────────────────────────────────────────────────────────────

function pageBg(doc) {
  doc.rect(0, 0, PW, PH).fill(C.bg);
}

function hairline(doc, y) {
  doc.moveTo(ML, y).lineTo(ML + CW, y)
    .strokeColor(C.border).lineWidth(0.4).stroke();
}

function footer(doc, pageNum, total, label) {
  doc.moveTo(ML, FOOTER_Y - 6).lineTo(ML + CW, FOOTER_Y - 6)
    .strokeColor(C.border).lineWidth(0.3).stroke();
  doc.font(F.label).fontSize(7.5).fillColor(C.muted)
    .text(label || 'VRIL LABS  ·  BASELINE SCAN', ML, FOOTER_Y, { width: CW * 0.65, characterSpacing: 1 });
  doc.font(F.label).fontSize(7.5).fillColor(C.muted)
    .text(`PAGE  ${pageNum}  OF  ${total}`, ML, FOOTER_Y, { width: CW, align: 'right', characterSpacing: 1 });
}

function addPage(doc) {
  doc.addPage();
  pageBg(doc);
  // running header strip
  doc.rect(0, 0, PW, 32).fill(C.surface);
  doc.moveTo(0, 32).lineTo(PW, 32).strokeColor(C.border).lineWidth(0.4).stroke();
  doc.font(F.label).fontSize(7).fillColor(C.muted)
    .text('VRIL LABS  ·  BASELINE SCAN', ML, 11, { characterSpacing: 1.5 });
  return ML + 48; // return starting y
}

function guardSpace(doc, needed, y, onNewPage) {
  if (y + needed > BODY_BOTTOM) return onNewPage();
  return y;
}

function sectionHeading(doc, title, y) {
  doc.rect(ML, y, 3, 16).fill(C.accent);
  doc.font(F.labelBd).fontSize(10).fillColor(C.ink)
    .text(title, ML + 12, y + 1, { characterSpacing: 1 });
  y += 22;
  hairline(doc, y);
  return y + 14;
}

// ── Main export ───────────────────────────────────────────────────────────────

function generateBloodworkPDF(data, opts) {
  return new Promise((resolve, reject) => {
    const {
      biomarkers    = [],
      overall_score,
      biological_age,
      insights      = [],
      peptide_stack,
    } = data;

    const patientName  = opts.patientName || 'VRIL Member';
    const reportDate   = opts.date        || new Date().toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
    const reportId     = 'BAS-' + Date.now().toString(36).toUpperCase().slice(-6);

    const doc = new PDFDocument({
      size: 'A4',
      bufferPages: true,
      margins: { top: ML, bottom: ML, left: ML, right: ML },
      info: { Title: `${patientName} — Baseline Scan`, Author: 'VRIL Labs' },
    });

    const stream = fs.createWriteStream(opts.outputPath);
    doc.pipe(stream);
    stream.on('error', reject);
    stream.on('finish', resolve);

    const pageLabels = ['VRIL LABS  ·  BASELINE SCAN'];
    doc.on('pageAdded', () => { pageLabels.push('VRIL LABS  ·  BASELINE SCAN'); });

    const newPage = () => {
      doc.addPage();
      pageBg(doc);
      doc.rect(0, 0, PW, 32).fill(C.surface);
      doc.moveTo(0, 32).lineTo(PW, 32).strokeColor(C.border).lineWidth(0.4).stroke();
      doc.font(F.label).fontSize(7).fillColor(C.muted)
        .text('VRIL LABS  ·  BASELINE SCAN', ML, 11, { characterSpacing: 1.5 });
      return ML + 48;
    };

    // ── COVER PAGE ────────────────────────────────────────────────────────────
    pageBg(doc);
    doc.rect(0, 0, PW, 6).fill(C.accent);

    // Logo + wordmark
    if (fs.existsSync(LOGO_PATH)) {
      doc.image(LOGO_PATH, ML, 14, { width: 32, height: 32 });
    }
    doc.font(F.labelBd).fontSize(9).fillColor(C.accent)
      .text('VRIL LABS', ML + 40, 19, { characterSpacing: 2.5 });
    doc.font(F.label).fontSize(7.5).fillColor(C.muted)
      .text('BASELINE BLOODWORK ANALYSIS', ML + 40, 32, { characterSpacing: 1.5 });

    // Patient block
    const midY = Math.round(PH * 0.38);
    doc.font(F.label).fontSize(8).fillColor(C.muted)
      .text('BASELINE SCAN REPORT', ML, midY - 24, { characterSpacing: 2.5 });
    doc.font(F.labelBd).fontSize(34).fillColor(C.ink)
      .text(patientName.toUpperCase(), ML, midY, { width: CW, characterSpacing: 0.8 });
    const afterNameY = doc.y + 10;
    hairline(doc, afterNameY);

    // Meta
    const metaY = afterNameY + 16;
    const colW  = CW / 3;
    [['REPORT DATE', reportDate], ['REPORT ID', reportId], ['TYPE', 'Baseline Scan']].forEach(([lbl, val], i) => {
      const x = ML + i * colW;
      doc.font(F.label).fontSize(7).fillColor(C.muted).text(lbl, x, metaY, { characterSpacing: 1, width: colW - 8 });
      doc.font(F.labelBd).fontSize(9.5).fillColor(C.ink).text(val, x, metaY + 12, { width: colW - 8 });
    });

    // Score strip
    const scoreY = metaY + 52;
    hairline(doc, scoreY);
    const scoreStripY = scoreY + 16;
    const score = overall_score ?? null;
    const scoreColor = score == null ? C.muted : score >= 75 ? C.optimal : score >= 50 ? C.inRange : C.outOfRange;
    if (score != null) {
      doc.font(F.labelBd).fontSize(52).fillColor(scoreColor).text(String(score), ML, scoreStripY);
      const afterScore = doc.y;
      doc.font(F.label).fontSize(8).fillColor(C.muted)
        .text('OVERALL HEALTH SCORE', ML, afterScore + 4, { characterSpacing: 1.5 });
    }
    if (biological_age != null) {
      const bioStr = typeof biological_age === 'object'
        ? String(biological_age.estimate ?? '—')
        : String(biological_age);
      doc.font(F.labelBd).fontSize(52).fillColor(C.accentLight).text(bioStr, ML + 120, scoreStripY);
      doc.font(F.label).fontSize(8).fillColor(C.muted)
        .text('BIOLOGICAL AGE', ML + 120, doc.y + 4, { characterSpacing: 1.5 });
    }

    // Biomarker counts on cover
    const normal    = biomarkers.filter(b => (b.status || '').toLowerCase() === 'normal').length;
    const abnormal  = biomarkers.length - normal;
    const countY    = scoreStripY + 90;
    hairline(doc, countY);
    [
      [String(biomarkers.length), 'MARKERS ANALYZED'],
      [String(normal),            'NORMAL'],
      [String(abnormal),          'FLAGGED'],
    ].forEach(([num, lbl], i) => {
      const x = ML + i * (CW / 3);
      doc.font(F.labelBd).fontSize(22).fillColor(i === 2 && abnormal > 0 ? C.outOfRange : C.ink)
        .text(num, x, countY + 14);
      doc.font(F.label).fontSize(7.5).fillColor(C.muted)
        .text(lbl, x, countY + 40, { characterSpacing: 1 });
    });

    // Bottom accent
    doc.rect(0, PH - 6, PW, 6).fill(C.accent);

    // ── SECTION 1: BIOMARKER PANEL ────────────────────────────────────────────
    let y = newPage();

    y = sectionHeading(doc, 'Biomarker Panel', y);

    // Group by category
    const grouped = {};
    for (const b of biomarkers) {
      const cat = (b.category || 'other').toLowerCase();
      if (!grouped[cat]) grouped[cat] = [];
      grouped[cat].push(b);
    }
    const cats = CATEGORY_ORDER.filter(c => grouped[c]);
    for (const cat of cats) {
      // category label
      y = guardSpace(doc, 60, y, () => { y = newPage(); return sectionHeading(doc, 'Biomarker Panel (cont.)', y); });
      doc.font(F.labelBd).fontSize(8).fillColor(C.accent)
        .text(cat.toUpperCase(), ML, y, { characterSpacing: 1.5 });
      y += 16;

      for (const b of grouped[cat]) {
        y = guardSpace(doc, 28, y, () => { const ny = newPage(); return sectionHeading(doc, 'Biomarker Panel (cont.)', ny); });

        const sc   = statusColor(b.status);
        const slbl = statusLabel(b.status);

        // Row background
        doc.rect(ML, y, CW, 24).fill(C.surface);
        doc.rect(ML, y, 3, 24).fill(sc);

        // Name
        doc.font(F.labelBd).fontSize(9.5).fillColor(C.ink)
          .text(String(b.name || ''), ML + 10, y + 7, { width: CW * 0.38 });

        // Value
        const valStr = `${b.value ?? ''}${b.unit ? ' ' + b.unit : ''}`;
        doc.font(F.body).fontSize(9).fillColor(C.gray)
          .text(valStr, ML + CW * 0.42, y + 7, { width: CW * 0.22 });

        // Reference range
        if (b.reference_min != null && b.reference_max != null) {
          const refStr = `${b.reference_min}–${b.reference_max}${b.unit ? ' ' + b.unit : ''}`;
          doc.font(F.label).fontSize(8).fillColor(C.muted)
            .text(`Ref: ${refStr}`, ML + CW * 0.64, y + 8, { width: CW * 0.2 });
        }

        // Status pill
        const pillX = ML + CW - 68;
        doc.save();
        doc.roundedRect(pillX, y + 5, 64, 14, 3).fill(sc);
        doc.restore();
        doc.font(F.labelBd).fontSize(6.5).fillColor(C.white)
          .text(slbl, pillX, y + 9, { width: 64, align: 'center', characterSpacing: 0.8 });

        y += 26;
      }
      y += 8;
    }

    // ── SECTION 2: INSIGHTS ───────────────────────────────────────────────────
    if (insights.length > 0) {
      y = guardSpace(doc, 80, y, () => newPage());
      y = sectionHeading(doc, 'Health Insights', y);

      for (let i = 0; i < insights.length; i++) {
        const text = String(insights[i] || '');
        if (!text.trim()) continue;

        doc.font(F.body).fontSize(10);
        const textH = doc.heightOfString(text, { width: CW - 28, lineGap: 3 });
        y = guardSpace(doc, textH + 18, y, () => newPage());

        // Number badge
        doc.save();
        doc.circle(ML + 9, y + 9, 8).fill(C.accent);
        doc.restore();
        doc.font(F.labelBd).fontSize(7).fillColor(C.white)
          .text(String(i + 1), ML + 1, y + 5, { width: 16, align: 'center' });

        doc.font(F.body).fontSize(10).fillColor(C.gray)
          .text(text, ML + 24, y, { width: CW - 28, lineGap: 3 });
        y = doc.y + 10;
      }
      y += 6;
    }

    // ── SECTION 3: PEPTIDE STACK ──────────────────────────────────────────────
    const stack = peptide_stack?.stack || [];
    if (stack.length > 0) {
      y = guardSpace(doc, 80, y, () => newPage());
      y = sectionHeading(doc, 'Peptide Stack', y);

      if (peptide_stack?.summary) {
        doc.font(F.body).fontSize(9.5).fillColor(C.muted)
          .text(String(peptide_stack.summary), ML, y, { width: CW, lineGap: 3 });
        y = doc.y + 16;
      }

      for (const p of stack) {
        const compound  = String(p.compound  || p.name  || '');
        const rationale = String(p.rationale || '');
        const dosing    = String(p.dosing    || '');
        const priority  = String(p.priority  || '');
        if (!compound) continue;

        doc.font(F.labelBd).fontSize(10);
        const nameH = doc.heightOfString(compound, { width: CW - 90 });
        doc.font(F.body).fontSize(9.5);
        const ratH  = rationale ? doc.heightOfString(rationale, { width: CW - 20, lineGap: 3 }) : 0;
        const dosH  = dosing    ? doc.heightOfString(dosing,    { width: CW - 20, lineGap: 3 }) : 0;
        const cardH = Math.max(nameH + 14 + ratH + (ratH ? 10 : 0) + dosH + (dosH ? 10 : 0) + 24, 56);

        y = guardSpace(doc, cardH, y, () => newPage());

        // Card background + left bar
        const prColor = priority === 'high' ? C.outOfRange : priority === 'medium' ? C.inRange : C.muted;
        doc.rect(ML, y, CW, cardH).fill(C.surface);
        doc.rect(ML, y, 3, cardH).fill(prColor);

        // Priority badge
        if (priority) {
          doc.save();
          doc.roundedRect(ML + CW - 70, y + 8, 66, 14, 3).fill(prColor);
          doc.restore();
          doc.font(F.labelBd).fontSize(6.5).fillColor(C.white)
            .text(priority.toUpperCase(), ML + CW - 70, y + 12, { width: 66, align: 'center', characterSpacing: 0.8 });
        }

        // Compound name
        doc.font(F.labelBd).fontSize(10).fillColor(C.ink)
          .text(compound, ML + 12, y + 10, { width: CW - 90 });
        let innerY = y + 10 + nameH + 6;

        if (rationale) {
          doc.font(F.label).fontSize(7.5).fillColor(C.muted).text('RATIONALE', ML + 12, innerY, { characterSpacing: 1 });
          innerY += 12;
          doc.font(F.body).fontSize(9.5).fillColor(C.gray)
            .text(rationale, ML + 12, innerY, { width: CW - 20, lineGap: 3 });
          innerY = doc.y + 8;
        }

        if (dosing) {
          doc.font(F.label).fontSize(7.5).fillColor(C.muted).text('DOSING', ML + 12, innerY, { characterSpacing: 1 });
          innerY += 12;
          doc.font(F.body).fontSize(9.5).fillColor(C.gray)
            .text(dosing, ML + 12, innerY, { width: CW - 20, lineGap: 3 });
        }

        y += cardH + 6;
      }
    }

    // ── DISCLAIMER ────────────────────────────────────────────────────────────
    y = guardSpace(doc, 60, y, () => newPage());
    y += 14;
    hairline(doc, y);
    y += 12;
    doc.font(F.body).fontSize(7.5).fillColor(C.muted)
      .text(
        'This report is generated by AI for informational and research purposes only. It does not constitute medical advice. ' +
        'Peptide recommendations are for research use only. Consult a licensed physician before making any health or supplementation decisions.',
        ML, y, { width: CW, lineGap: 2 }
      );

    // ── STAMP PAGE NUMBERS ────────────────────────────────────────────────────
    doc.flushPages();
    const range = doc.bufferedPageRange();
    const total = range.count;
    for (let i = 0; i < total; i++) {
      doc.switchToPage(range.start + i);
      footer(doc, i + 1, total, pageLabels[i]);
    }

    doc.end();
  });
}

module.exports = { generateBloodworkPDF };
