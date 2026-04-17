/**
 * generateBloodworkPDF
 * Clean white professional medical report with defensive pagination.
 */

const STATUS = {
  low:      { label: 'LOW',      bg: [219, 234, 254], text: [37, 99, 235] },
  normal:   { label: 'NORMAL',   bg: [220, 252, 231], text: [22, 163, 74] },
  high:     { label: 'HIGH',     bg: [254, 243, 199], text: [180, 83, 9] },
  critical: { label: 'CRITICAL', bg: [254, 226, 226], text: [185, 28, 28] },
};

const CATEGORY_ORDER = [
  'hormones', 'lipids', 'metabolic', 'cbc',
  'inflammation', 'liver', 'kidney', 'other',
];

const BG = [255, 255, 255];
const INK = [17, 24, 39];
const MID = [75, 85, 99];
const FAINT = [156, 163, 175];
const RULE = [229, 231, 235];
const SURF = [249, 250, 251];
const ACCENT_BG = [238, 242, 255];
const ACCENT_INK = [67, 56, 202];

export async function generateBloodworkPDF({ data, username }) {
  const { default: jsPDF } = await import('jspdf');

  const {
    biomarkers = [],
    insights = [],
    peptide_stack,
    overall_score,
    biological_age,
  } = data;

  const doc = new jsPDF({ unit: 'pt', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const marginLeft = 48;
  const marginRight = pageWidth - 48;
  const textWidth = marginRight - marginLeft;
  const bodyBottom = pageHeight - 60;

  const cols = {
    name: { x: marginLeft, w: 195 },
    value: { x: marginLeft + 200, w: 90 },
    range: { x: marginLeft + 295, w: 130 },
    status: { x: marginRight, w: 60 },
  };

  let y = 0;

  function lineHeight(step, lines) {
    return (Array.isArray(lines) ? lines.length : 1) * step;
  }

  function splitText(text, width) {
    return doc.splitTextToSize(String(text || ''), width);
  }

  function paintBackground() {
    doc.setFillColor(...BG);
    doc.rect(0, 0, pageWidth, pageHeight, 'F');
  }

  function paintTopBar() {
    doc.setFillColor(...ACCENT_BG);
    doc.rect(0, 0, pageWidth, 4, 'F');
  }

  function addPage() {
    doc.addPage();
    paintBackground();
    paintTopBar();
    y = 48;
  }

  function ensureSpace(needed = 40) {
    if (y + needed > bodyBottom) {
      addPage();
      return true;
    }
    return false;
  }

  function drawBiomarkerHeading() {
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11);
    doc.setTextColor(...INK);
    doc.text('Biomarker Results', marginLeft, y);
    y += 16;
  }

  function drawBiomarkerTableHeader() {
    doc.setFillColor(...SURF);
    doc.rect(marginLeft, y - 10, textWidth, 18, 'F');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7);
    doc.setTextColor(...FAINT);
    doc.text('MARKER', cols.name.x + 6, y);
    doc.text('VALUE', cols.value.x, y);
    doc.text('REFERENCE RANGE', cols.range.x, y);
    doc.text('STATUS', cols.status.x, y, { align: 'right' });
    doc.setDrawColor(...RULE);
    doc.setLineWidth(0.5);
    doc.line(marginLeft, y + 4, marginRight, y + 4);
    y += 16;
  }

  function drawCategoryHeader(category) {
    doc.setFillColor(243, 244, 246);
    doc.rect(marginLeft, y - 8, textWidth, 16, 'F');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.5);
    doc.setTextColor(...MID);
    doc.text(category.charAt(0).toUpperCase() + category.slice(1), marginLeft + 6, y);
    y += 14;
  }

  function drawInsightsHeading() {
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11);
    doc.setTextColor(...INK);
    doc.text('Health Insights', marginLeft, y);
    y += 14;
  }

  function drawPeptideHeading() {
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11);
    doc.setTextColor(...INK);
    doc.text('Personalized Peptide Stack', marginLeft, y);
    y += 6;
  }

  paintBackground();
  paintTopBar();

  y = 36;

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(18);
  doc.setTextColor(...ACCENT_INK);
  doc.text('VRIL LABS', marginLeft, y);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.setTextColor(...FAINT);
  doc.text('Bloodwork Analysis Report', marginLeft, y + 13);

  const date = new Date().toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  });

  doc.setFontSize(8);
  doc.setTextColor(...MID);
  doc.text(date, marginRight, y, { align: 'right' });

  if (username) {
    doc.setTextColor(...FAINT);
    doc.text(username, marginRight, y + 13, { align: 'right' });
  }

  y += 26;

  doc.setDrawColor(...RULE);
  doc.setLineWidth(1);
  doc.line(marginLeft, y, marginRight, y);
  y += 20;

  const cards = [];
  if (overall_score != null) cards.push({ label: 'Health Score', value: `${overall_score}`, unit: '/ 100' });
  if (biological_age != null) cards.push({ label: 'Biological Age', value: `${biological_age}`, unit: 'yrs' });
  cards.push({ label: 'Biomarkers', value: `${biomarkers.length}`, unit: 'tested' });

  const cardWidth = (textWidth - (cards.length - 1) * 10) / cards.length;
  cards.forEach((card, index) => {
    const x = marginLeft + index * (cardWidth + 10);

    doc.setFillColor(...SURF);
    doc.setDrawColor(...RULE);
    doc.setLineWidth(0.5);
    doc.roundedRect(x, y, cardWidth, 56, 4, 4, 'FD');

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7);
    doc.setTextColor(...FAINT);
    doc.text(card.label.toUpperCase(), x + 14, y + 16);

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(22);
    doc.setTextColor(...INK);
    doc.text(card.value, x + 14, y + 42);

    const valueWidth = doc.getTextWidth(card.value);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9);
    doc.setTextColor(...FAINT);
    doc.text(card.unit, x + 14 + valueWidth + 5, y + 42);
  });

  y += 72;

  const grouped = CATEGORY_ORDER.reduce((acc, category) => {
    const items = biomarkers.filter((marker) => marker.category === category);
    if (items.length) acc[category] = items;
    return acc;
  }, {});

  if (Object.keys(grouped).length) {
    drawBiomarkerHeading();
    drawBiomarkerTableHeader();

    Object.entries(grouped).forEach(([category, markers]) => {
      ensureSpace(42);
      drawCategoryHeader(category);

      markers.forEach((marker, index) => {
        const nameLines = splitText(marker.name || '', cols.name.w - 8);
        const valueLines = splitText(`${marker.value ?? '-'} ${marker.unit || ''}`, cols.value.w);
        const rangeText = marker.reference_min != null && marker.reference_max != null
          ? `${marker.reference_min} - ${marker.reference_max} ${marker.unit || ''}`
          : '-';
        const rangeLines = splitText(rangeText, cols.range.w);
        const rowHeight = Math.max(
          18,
          lineHeight(10, nameLines),
          lineHeight(10, valueLines),
          lineHeight(9, rangeLines)
        ) + 8;

        if (ensureSpace(rowHeight + 8)) {
          drawBiomarkerHeading();
          drawBiomarkerTableHeader();
          drawCategoryHeader(category);
        }

        if (index % 2 === 0) {
          doc.setFillColor(252, 252, 253);
          doc.rect(marginLeft, y - 10, textWidth, rowHeight, 'F');
        }

        doc.setFont('helvetica', 'normal');
        doc.setFontSize(8.5);
        doc.setTextColor(...INK);
        doc.text(nameLines, cols.name.x + 6, y);

        doc.setFont('helvetica', 'bold');
        doc.setFontSize(8.5);
        doc.setTextColor(...MID);
        doc.text(valueLines, cols.value.x, y);

        doc.setFont('helvetica', 'normal');
        doc.setFontSize(8);
        doc.setTextColor(...FAINT);
        doc.text(rangeLines, cols.range.x, y);

        const badge = STATUS[marker.status] || STATUS.normal;
        const badgeWidth = 44;
        const badgeX = cols.status.x - badgeWidth;
        doc.setFillColor(...badge.bg);
        doc.roundedRect(badgeX, y - 9, badgeWidth, 13, 2, 2, 'F');
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(6.5);
        doc.setTextColor(...badge.text);
        doc.text(badge.label, badgeX + badgeWidth / 2, y, { align: 'center' });

        doc.setDrawColor(...RULE);
        doc.setLineWidth(0.3);
        doc.line(marginLeft, y + rowHeight - 4, marginRight, y + rowHeight - 4);

        y += rowHeight;
      });

      y += 4;
    });
  }

  if (insights.length) {
    ensureSpace(50);
    y += 8;
    drawInsightsHeading();

    insights.forEach((insight, index) => {
      const lines = splitText(insight, textWidth - 32);
      const rowHeight = lineHeight(13, lines) + 10;

      if (ensureSpace(rowHeight + 12)) {
        y += 8;
        drawInsightsHeading();
      }

      if (index % 2 === 0) {
        doc.setFillColor(...SURF);
        doc.rect(marginLeft, y - 10, textWidth, rowHeight, 'F');
      }

      doc.setFont('helvetica', 'bold');
      doc.setFontSize(9);
      doc.setTextColor(...ACCENT_INK);
      doc.text(String(index + 1).padStart(2, '0'), marginLeft + 6, y);

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8.5);
      doc.setTextColor(...MID);
      doc.text(lines, marginLeft + 28, y);

      y += rowHeight - 2;
    });
  }

  if (peptide_stack?.stack?.length) {
    ensureSpace(50);
    y += 12;
    drawPeptideHeading();

    if (peptide_stack.summary) {
      const summaryLines = splitText(peptide_stack.summary, textWidth);
      const summaryHeight = lineHeight(12, summaryLines) + 12;

      if (ensureSpace(summaryHeight + 18)) {
        y += 12;
        drawPeptideHeading();
      }

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8.5);
      doc.setTextColor(...MID);
      doc.text(summaryLines, marginLeft, y + 12);
      y += lineHeight(12, summaryLines) + 18;
    }

    peptide_stack.stack.forEach((item) => {
      const titleBase = item.compound || '';
      const title = item.available === false ? `${titleBase}  (not carried)` : titleBase;
      const goalText = Array.isArray(item.goal_alignment) && item.goal_alignment.length
        ? `GOALS: ${item.goal_alignment.join(' · ').toUpperCase()}`
        : '';
      const shopLine = item.available && item.product_url ? `Shop: ${item.product_url}` : '';

      const titleLines = splitText(title, textWidth - 24);
      const goalLines = goalText ? splitText(goalText, textWidth - 24) : [];
      const rationaleLines = splitText(item.rationale || '', textWidth - 24);
      const dosingLines = splitText(item.dosing || '', textWidth - 24);
      const shopLines = shopLine ? splitText(shopLine, textWidth - 24) : [];

      const goalBlockHeight = goalLines.length ? lineHeight(9, goalLines) + 4 : 0;
      const shopBlockHeight = shopLines.length ? lineHeight(9, shopLines) + 4 : 0;

      const cardHeight = 22
        + lineHeight(11, titleLines)
        + goalBlockHeight
        + lineHeight(11, rationaleLines)
        + lineHeight(9, dosingLines)
        + shopBlockHeight
        + 18;

      if (ensureSpace(cardHeight + 10)) {
        y += 12;
        drawPeptideHeading();
      }

      doc.setFillColor(...SURF);
      doc.setDrawColor(...RULE);
      doc.setLineWidth(0.5);
      doc.roundedRect(marginLeft, y, textWidth, cardHeight, 4, 4, 'FD');

      doc.setFillColor(...ACCENT_INK);
      doc.roundedRect(marginLeft, y, 4, cardHeight, 2, 2, 'F');

      doc.setFont('helvetica', 'bold');
      doc.setFontSize(10);
      doc.setTextColor(...INK);
      doc.text(titleLines, marginLeft + 16, y + 15);

      let cursorY = y + 15 + lineHeight(11, titleLines) + 2;

      if (goalLines.length) {
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(7);
        doc.setTextColor(...FAINT);
        doc.text(goalLines, marginLeft + 16, cursorY);
        cursorY += goalBlockHeight;
      }

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8);
      doc.setTextColor(...MID);
      doc.text(rationaleLines, marginLeft + 16, cursorY);

      doc.setFont('helvetica', 'bold');
      doc.setFontSize(7.5);
      doc.setTextColor(...FAINT);
      const dosingY = y + cardHeight - 12 - (shopBlockHeight || 0);
      doc.text(dosingLines, marginLeft + 16, dosingY);

      if (shopLines.length) {
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(7);
        doc.setTextColor(...MID);
        doc.text(shopLines, marginLeft + 16, y + cardHeight - 6);
      }

      y += cardHeight + 10;
    });

    if (peptide_stack.cart_url) {
      const cartLabel = 'Cart: ' + peptide_stack.cart_url;
      const cartLines = splitText(cartLabel, textWidth);
      const cartHeight = lineHeight(10, cartLines) + 6;
      if (ensureSpace(cartHeight + 6)) {
        y += 12;
        drawPeptideHeading();
      }
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(8);
      doc.setTextColor(...INK);
      doc.text(cartLines, marginLeft, y + 10);
      y += cartHeight + 6;
    }
  }

  const disclaimer = 'This report is produced using advanced analytical methods for research and informational use only. It is not medical advice. Always consult a licensed physician before making health or supplementation decisions. · VRIL Labs - vrillabs.com';
  const disclaimerLines = splitText(disclaimer, textWidth);
  const disclaimerHeight = 24 + lineHeight(9, disclaimerLines);

  ensureSpace(disclaimerHeight);
  y += 14;

  doc.setDrawColor(...RULE);
  doc.setLineWidth(0.5);
  doc.line(marginLeft, y, marginRight, y);
  y += 10;

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7);
  doc.setTextColor(...FAINT);
  doc.text(disclaimerLines, marginLeft, y);

  const totalPages = doc.internal.getNumberOfPages();
  for (let page = 1; page <= totalPages; page++) {
    doc.setPage(page);
    doc.setFontSize(7);
    doc.setTextColor(...FAINT);
    doc.text(`${page} / ${totalPages}`, marginRight, pageHeight - 20, { align: 'right' });
  }

  doc.save(`vril-bloodwork-${new Date().toISOString().slice(0, 10)}.pdf`);
}
