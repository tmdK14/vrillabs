/**
 * generateBloodworkPDF
 * Uses jsPDF to build a VRIL-branded bloodwork report client-side.
 * Call on button click — no React wrapper needed.
 */

const STATUS_COLOR = {
  low:      [96,  165, 250],   // blue-400
  normal:   [74,  222, 128],   // green-400
  high:     [250, 204,  21],   // yellow-400
  critical: [248, 113, 113],   // red-400
};

const CATEGORY_ORDER = [
  'hormones', 'lipids', 'metabolic', 'cbc',
  'inflammation', 'liver', 'kidney', 'other',
];

function formatDate() {
  return new Date().toLocaleDateString('en-US', {
    year: 'numeric', month: 'long', day: 'numeric',
  });
}

function hexFromRgb([r, g, b]) {
  return `#${r.toString(16).padStart(2,'0')}${g.toString(16).padStart(2,'0')}${b.toString(16).padStart(2,'0')}`;
}

export async function generateBloodworkPDF({ data, username }) {
  const { default: jsPDF } = await import('jspdf');

  const {
    biomarkers     = [],
    insights       = [],
    peptide_stack,
    overall_score,
    biological_age,
  } = data;

  const doc  = new jsPDF({ unit: 'pt', format: 'a4' });
  const W    = doc.internal.pageSize.getWidth();   // 595
  const H    = doc.internal.pageSize.getHeight();  // 842
  const ML   = 48;  // margin left
  const MR   = W - 48;  // margin right
  const TW   = MR - ML; // text width

  // ── Background ──────────────────────────────────────────────────────────────
  doc.setFillColor(10, 10, 15);
  doc.rect(0, 0, W, H, 'F');

  let y = 48;

  // ── Helper: new page ────────────────────────────────────────────────────────
  function newPage() {
    doc.addPage();
    doc.setFillColor(10, 10, 15);
    doc.rect(0, 0, W, H, 'F');
    y = 48;
  }

  function checkPageBreak(needed = 40) {
    if (y + needed > H - 48) newPage();
  }

  // ── Header ──────────────────────────────────────────────────────────────────
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(22);
  doc.setTextColor(255, 255, 255);
  doc.text('VRIL', ML, y);

  // Right-side meta
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7);
  doc.setTextColor(100, 100, 110);
  doc.text('REPORT DATE', MR, y - 8, { align: 'right' });
  doc.setTextColor(140, 140, 150);
  doc.setFontSize(8);
  doc.text(formatDate(), MR, y, { align: 'right' });

  if (username) {
    doc.setFontSize(7);
    doc.setTextColor(100, 100, 110);
    doc.text('SUBJECT', MR, y + 14, { align: 'right' });
    doc.setTextColor(140, 140, 150);
    doc.setFontSize(8);
    doc.text(username, MR, y + 24, { align: 'right' });
  }

  y += 20;

  // Divider
  doc.setDrawColor(50, 50, 60);
  doc.setLineWidth(0.5);
  doc.line(ML, y, MR, y);
  y += 16;

  // Report title
  doc.setFontSize(7);
  doc.setTextColor(80, 80, 90);
  doc.setFont('helvetica', 'normal');
  doc.text('BLOODWORK ANALYSIS', ML, y);
  y += 14;

  doc.setFontSize(20);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(255, 255, 255);
  doc.text('Your Lab Results', ML, y);
  y += 28;

  // ── Score boxes ─────────────────────────────────────────────────────────────
  const boxes = [];
  if (overall_score  != null) boxes.push({ label: 'HEALTH SCORE',     value: `${overall_score} / 100` });
  if (biological_age != null) boxes.push({ label: 'BIOLOGICAL AGE',   value: `${biological_age} yrs` });
  boxes.push({ label: 'BIOMARKERS TESTED', value: String(biomarkers.length) });

  if (boxes.length > 0) {
    const bw = TW / boxes.length - 6;
    boxes.forEach((box, i) => {
      const bx = ML + i * (bw + 8);
      doc.setFillColor(20, 20, 28);
      doc.setDrawColor(50, 50, 65);
      doc.setLineWidth(0.5);
      doc.roundedRect(bx, y, bw, 52, 2, 2, 'FD');

      doc.setFontSize(7);
      doc.setFont('helvetica', 'normal');
      doc.setTextColor(80, 80, 90);
      doc.text(box.label, bx + 12, y + 16);

      doc.setFontSize(18);
      doc.setFont('helvetica', 'bold');
      doc.setTextColor(255, 255, 255);
      doc.text(box.value, bx + 12, y + 38);
    });
    y += 68;
  }

  // ── Biomarkers ──────────────────────────────────────────────────────────────
  const grouped = CATEGORY_ORDER.reduce((acc, cat) => {
    const items = biomarkers.filter(b => b.category === cat);
    if (items.length > 0) acc[cat] = items;
    return acc;
  }, {});

  if (Object.keys(grouped).length > 0) {
    checkPageBreak(40);
    doc.setFontSize(7);
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(80, 80, 90);
    doc.text('BIOMARKER RESULTS', ML, y);
    y += 14;

    // Table header
    doc.setFillColor(20, 20, 28);
    doc.rect(ML, y - 8, TW, 18, 'F');
    doc.setFontSize(7);
    doc.setTextColor(80, 80, 90);
    doc.text('MARKER',          ML + 6,       y);
    doc.text('VALUE',           ML + 200,     y);
    doc.text('REFERENCE RANGE', ML + 300,     y);
    doc.text('STATUS',          MR - 6,       y, { align: 'right' });
    y += 14;

    Object.entries(grouped).forEach(([cat, markers]) => {
      checkPageBreak(30);

      // Category label
      doc.setFontSize(7);
      doc.setFont('helvetica', 'bold');
      doc.setTextColor(70, 70, 80);
      doc.text(cat.toUpperCase(), ML, y);
      y += 12;

      markers.forEach(m => {
        checkPageBreak(18);

        // Row divider
        doc.setDrawColor(30, 30, 38);
        doc.setLineWidth(0.3);
        doc.line(ML, y - 6, MR, y - 6);

        const color = STATUS_COLOR[m.status] || [200, 200, 200];

        doc.setFontSize(9);
        doc.setFont('helvetica', 'normal');
        doc.setTextColor(200, 200, 210);
        doc.text(String(m.name || ''), ML + 6, y, { maxWidth: 185 });

        doc.setTextColor(160, 160, 170);
        doc.text(`${m.value ?? '—'} ${m.unit || ''}`, ML + 200, y);

        const range = (m.reference_min != null && m.reference_max != null)
          ? `${m.reference_min} – ${m.reference_max} ${m.unit || ''}`
          : '—';
        doc.setTextColor(100, 100, 110);
        doc.text(range, ML + 300, y);

        doc.setFont('helvetica', 'bold');
        doc.setFontSize(7);
        doc.setTextColor(...color);
        doc.text((m.status || '').toUpperCase(), MR - 6, y, { align: 'right' });

        y += 16;
      });

      y += 4;
    });
  }

  // ── Insights ────────────────────────────────────────────────────────────────
  if (insights.length > 0) {
    checkPageBreak(40);
    y += 8;
    doc.setFontSize(7);
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(80, 80, 90);
    doc.text('HEALTH INSIGHTS', ML, y);
    y += 14;

    insights.forEach((insight, i) => {
      const lines = doc.splitTextToSize(insight, TW - 28);
      checkPageBreak(lines.length * 13 + 10);

      doc.setFontSize(8);
      doc.setFont('helvetica', 'bold');
      doc.setTextColor(70, 70, 80);
      doc.text(String(i + 1).padStart(2, '0'), ML, y);

      doc.setFont('helvetica', 'normal');
      doc.setTextColor(160, 160, 170);
      doc.text(lines, ML + 24, y);
      y += lines.length * 13 + 8;
    });
  }

  // ── Peptide stack ────────────────────────────────────────────────────────────
  if (peptide_stack?.stack?.length > 0) {
    checkPageBreak(40);
    y += 8;
    doc.setFontSize(7);
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(80, 80, 90);
    doc.text('PERSONALIZED PEPTIDE STACK', ML, y);
    y += 6;

    if (peptide_stack.summary) {
      const summaryLines = doc.splitTextToSize(peptide_stack.summary, TW);
      checkPageBreak(summaryLines.length * 12 + 10);
      doc.setFontSize(8);
      doc.setTextColor(120, 120, 130);
      doc.text(summaryLines, ML, y + 10);
      y += summaryLines.length * 12 + 14;
    }

    peptide_stack.stack.forEach(item => {
      const ratLines  = doc.splitTextToSize(item.rationale || '', TW - 16);
      const cardH     = 14 + ratLines.length * 11 + 20;
      checkPageBreak(cardH + 8);

      doc.setFillColor(18, 18, 25);
      doc.setDrawColor(50, 50, 65);
      doc.setLineWidth(0.5);
      doc.roundedRect(ML, y, TW, cardH, 2, 2, 'FD');

      doc.setFontSize(11);
      doc.setFont('helvetica', 'bold');
      doc.setTextColor(230, 230, 240);
      doc.text(item.compound || '', ML + 12, y + 16);

      doc.setFontSize(8);
      doc.setFont('helvetica', 'normal');
      doc.setTextColor(120, 120, 130);
      doc.text(ratLines, ML + 12, y + 30);

      doc.setFontSize(8);
      doc.setTextColor(90, 90, 100);
      doc.text(item.dosing || '', ML + 12, y + cardH - 8);

      y += cardH + 8;
    });
  }

  // ── Disclaimer ───────────────────────────────────────────────────────────────
  checkPageBreak(40);
  y += 16;
  doc.setDrawColor(40, 40, 50);
  doc.setLineWidth(0.5);
  doc.line(ML, y, MR, y);
  y += 12;

  const disclaimer = 'This report is generated by AI for informational and research purposes only. It does not constitute medical advice. Consult a licensed physician before making any health or supplementation decisions. VRIL Labs — vrillabs.com';
  const dLines = doc.splitTextToSize(disclaimer, TW);
  doc.setFontSize(7);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(60, 60, 70);
  doc.text(dLines, ML, y);

  // ── Page numbers ─────────────────────────────────────────────────────────────
  const totalPages = doc.internal.getNumberOfPages();
  for (let p = 1; p <= totalPages; p++) {
    doc.setPage(p);
    doc.setFontSize(7);
    doc.setTextColor(60, 60, 70);
    doc.text(`${p} / ${totalPages}`, MR, H - 24, { align: 'right' });
  }

  // ── Save ─────────────────────────────────────────────────────────────────────
  doc.save(`vril-bloodwork-${new Date().toISOString().slice(0, 10)}.pdf`);
}
