/**
 * generateBloodworkPDF
 * Clean white professional medical report — VRIL branded.
 */

const STATUS = {
  low:      { label: 'LOW',      bg: [219, 234, 254], text: [37,  99,  235] },
  normal:   { label: 'NORMAL',   bg: [220, 252, 231], text: [22,  163,  74] },
  high:     { label: 'HIGH',     bg: [254, 243, 199], text: [180, 83,    9] },
  critical: { label: 'CRITICAL', bg: [254, 226, 226], text: [185,  28,  28] },
};

const CATEGORY_ORDER = [
  'hormones','lipids','metabolic','cbc',
  'inflammation','liver','kidney','other',
];

const BG   = [255, 255, 255];
const INK  = [17,  24,  39];   // gray-900
const MID  = [75,  85,  99];   // gray-600
const FAINT= [156, 163, 175];  // gray-400
const RULE = [229, 231, 235];  // gray-200
const SURF = [249, 250, 251];  // gray-50
const ACCENT_BG  = [238, 242, 255]; // indigo tint
const ACCENT_INK = [67,  56, 202];  // indigo-700

export async function generateBloodworkPDF({ data, username }) {
  const { default: jsPDF } = await import('jspdf');

  const {
    biomarkers     = [],
    insights       = [],
    peptide_stack,
    overall_score,
    biological_age,
  } = data;

  const doc = new jsPDF({ unit: 'pt', format: 'a4' });
  const W   = doc.internal.pageSize.getWidth();
  const H   = doc.internal.pageSize.getHeight();
  const ML  = 48;
  const MR  = W - 48;
  const TW  = MR - ML;

  // ── Background white ────────────────────────────────────────────────────────
  function paintBackground() {
    doc.setFillColor(...BG);
    doc.rect(0, 0, W, H, 'F');
  }
  paintBackground();

  let y = 0;

  function newPage() {
    doc.addPage();
    paintBackground();
    y = 48;
    // Repeat subtle top bar
    doc.setFillColor(...ACCENT_BG);
    doc.rect(0, 0, W, 4, 'F');
  }

  function checkPageBreak(needed = 40) {
    if (y + needed > H - 60) newPage();
  }

  // ── Top accent bar ───────────────────────────────────────────────────────────
  doc.setFillColor(...ACCENT_BG);
  doc.rect(0, 0, W, 4, 'F');

  y = 36;

  // ── Header ──────────────────────────────────────────────────────────────────
  // Left: brand
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(18);
  doc.setTextColor(...ACCENT_INK);
  doc.text('VRIL LABS', ML, y);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.setTextColor(...FAINT);
  doc.text('Bloodwork Analysis Report', ML, y + 13);

  // Right: meta
  const date = new Date().toLocaleDateString('en-US', { year:'numeric', month:'long', day:'numeric' });
  doc.setFontSize(8);
  doc.setTextColor(...MID);
  doc.text(date, MR, y, { align: 'right' });
  if (username) {
    doc.setTextColor(...FAINT);
    doc.text(username, MR, y + 13, { align: 'right' });
  }

  y += 26;

  // Header rule
  doc.setDrawColor(...RULE);
  doc.setLineWidth(1);
  doc.line(ML, y, MR, y);
  y += 20;

  // ── Score cards ──────────────────────────────────────────────────────────────
  const cards = [];
  if (overall_score  != null) cards.push({ label: 'Health Score',     value: `${overall_score}`, unit: '/ 100' });
  if (biological_age != null) cards.push({ label: 'Biological Age',   value: `${biological_age}`, unit: 'yrs' });
  cards.push({ label: 'Biomarkers', value: `${biomarkers.length}`, unit: 'tested' });

  const cw = (TW - (cards.length - 1) * 10) / cards.length;
  cards.forEach((card, i) => {
    const cx = ML + i * (cw + 10);

    // Card bg + border
    doc.setFillColor(...SURF);
    doc.setDrawColor(...RULE);
    doc.setLineWidth(0.5);
    doc.roundedRect(cx, y, cw, 56, 4, 4, 'FD');

    // Label
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7);
    doc.setTextColor(...FAINT);
    doc.text(card.label.toUpperCase(), cx + 14, y + 16);

    // Value
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(22);
    doc.setTextColor(...INK);
    doc.text(card.value, cx + 14, y + 42);

    // Measure value width at size 22 BEFORE switching font
    const valW = doc.getTextWidth(card.value);

    // Unit — drawn baseline-aligned with the number
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9);
    doc.setTextColor(...FAINT);
    doc.text(card.unit, cx + 14 + valW + 5, y + 42);
  });

  y += 72;

  // ── Biomarker table ──────────────────────────────────────────────────────────
  const grouped = CATEGORY_ORDER.reduce((acc, cat) => {
    const items = biomarkers.filter(b => b.category === cat);
    if (items.length) acc[cat] = items;
    return acc;
  }, {});

  if (Object.keys(grouped).length) {
    // Section heading
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11);
    doc.setTextColor(...INK);
    doc.text('Biomarker Results', ML, y);
    y += 16;

    // Column config
    const COL = {
      name:   { x: ML,       w: 195 },
      value:  { x: ML + 200, w: 90  },
      range:  { x: ML + 295, w: 130 },
      status: { x: MR,       w: 60, right: true },
    };

    // Table header row
    doc.setFillColor(...SURF);
    doc.rect(ML, y - 10, TW, 18, 'F');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7);
    doc.setTextColor(...FAINT);
    doc.text('MARKER',          COL.name.x   + 6, y);
    doc.text('VALUE',           COL.value.x,      y);
    doc.text('REFERENCE RANGE', COL.range.x,      y);
    doc.text('STATUS',          COL.status.x,     y, { align: 'right' });

    // Bottom border of header
    doc.setDrawColor(...RULE);
    doc.setLineWidth(0.5);
    doc.line(ML, y + 4, MR, y + 4);
    y += 16;

    Object.entries(grouped).forEach(([cat, markers]) => {
      checkPageBreak(28 + markers.length * 20);

      // Category sub-header
      doc.setFillColor(243, 244, 246);
      doc.rect(ML, y - 8, TW, 16, 'F');
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(7.5);
      doc.setTextColor(...MID);
      doc.text(cat.charAt(0).toUpperCase() + cat.slice(1), ML + 6, y);
      y += 14;

      markers.forEach((m, idx) => {
        checkPageBreak(22);

        // Alternating row bg
        if (idx % 2 === 0) {
          doc.setFillColor(252, 252, 253);
          doc.rect(ML, y - 10, TW, 18, 'F');
        }

        // Marker name
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(8.5);
        doc.setTextColor(...INK);
        doc.text(String(m.name || ''), COL.name.x + 6, y, { maxWidth: COL.name.w - 8 });

        // Value
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(8.5);
        doc.setTextColor(...MID);
        doc.text(`${m.value ?? '—'} ${m.unit || ''}`, COL.value.x, y);

        // Range
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(8);
        doc.setTextColor(...FAINT);
        const range = (m.reference_min != null && m.reference_max != null)
          ? `${m.reference_min} – ${m.reference_max} ${m.unit || ''}`
          : '—';
        doc.text(range, COL.range.x, y);

        // Status badge
        const st = STATUS[m.status] || STATUS.normal;
        const badgeW = 44;
        const badgeX = COL.status.x - badgeW;
        doc.setFillColor(...st.bg);
        doc.roundedRect(badgeX, y - 9, badgeW, 13, 2, 2, 'F');
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(6.5);
        doc.setTextColor(...st.text);
        doc.text(st.label, badgeX + badgeW / 2, y, { align: 'center' });

        // Row separator
        doc.setDrawColor(...RULE);
        doc.setLineWidth(0.3);
        doc.line(ML, y + 6, MR, y + 6);

        y += 18;
      });

      y += 4;
    });
  }

  // ── Insights ─────────────────────────────────────────────────────────────────
  if (insights.length) {
    checkPageBreak(50);
    y += 8;

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11);
    doc.setTextColor(...INK);
    doc.text('Health Insights', ML, y);
    y += 14;

    insights.forEach((insight, i) => {
      const lines = doc.splitTextToSize(insight, TW - 32);
      checkPageBreak(lines.length * 13 + 12);

      // Row bg
      if (i % 2 === 0) {
        doc.setFillColor(...SURF);
        doc.rect(ML, y - 10, TW, lines.length * 13 + 10, 'F');
      }

      // Number
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(9);
      doc.setTextColor(...ACCENT_INK);
      doc.text(String(i + 1).padStart(2, '0'), ML + 6, y);

      // Text
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8.5);
      doc.setTextColor(...MID);
      doc.text(lines, ML + 28, y);

      y += lines.length * 13 + 8;
    });
  }

  // ── Peptide Stack ─────────────────────────────────────────────────────────────
  if (peptide_stack?.stack?.length) {
    checkPageBreak(50);
    y += 12;

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11);
    doc.setTextColor(...INK);
    doc.text('Personalized Peptide Stack', ML, y);
    y += 6;

    if (peptide_stack.summary) {
      const sLines = doc.splitTextToSize(peptide_stack.summary, TW);
      checkPageBreak(sLines.length * 12 + 12);
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8.5);
      doc.setTextColor(...MID);
      doc.text(sLines, ML, y + 12);
      y += sLines.length * 12 + 18;
    }

    peptide_stack.stack.forEach((item) => {
      const ratLines = doc.splitTextToSize(item.rationale || '', TW - 24);
      const cardH    = 18 + ratLines.length * 11 + 22;
      checkPageBreak(cardH + 10);

      // Card
      doc.setFillColor(...SURF);
      doc.setDrawColor(...RULE);
      doc.setLineWidth(0.5);
      doc.roundedRect(ML, y, TW, cardH, 4, 4, 'FD');

      // Left accent strip
      doc.setFillColor(...ACCENT_INK);
      doc.roundedRect(ML, y, 4, cardH, 2, 2, 'F');

      // Compound name
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(10);
      doc.setTextColor(...INK);
      doc.text(item.compound || '', ML + 16, y + 15);

      // Rationale
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8);
      doc.setTextColor(...MID);
      doc.text(ratLines, ML + 16, y + 28);

      // Dosing
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(7.5);
      doc.setTextColor(...FAINT);
      doc.text(item.dosing || '', ML + 16, y + cardH - 8);

      y += cardH + 10;
    });
  }

  // ── Footer / Disclaimer ───────────────────────────────────────────────────────
  checkPageBreak(36);
  y += 14;
  doc.setDrawColor(...RULE);
  doc.setLineWidth(0.5);
  doc.line(ML, y, MR, y);
  y += 10;

  const disc = 'This report is produced using advanced analytical methods for research and informational use only. It is not medical advice. Always consult a licensed physician before making health or supplementation decisions.  ·  VRIL Labs — vrillabs.com';
  const dLines = doc.splitTextToSize(disc, TW);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7);
  doc.setTextColor(...FAINT);
  doc.text(dLines, ML, y);

  // ── Page numbers ──────────────────────────────────────────────────────────────
  const total = doc.internal.getNumberOfPages();
  for (let p = 1; p <= total; p++) {
    doc.setPage(p);
    doc.setFontSize(7);
    doc.setTextColor(...FAINT);
    doc.text(`${p} / ${total}`, MR, H - 20, { align: 'right' });
  }

  doc.save(`vril-bloodwork-${new Date().toISOString().slice(0, 10)}.pdf`);
}
